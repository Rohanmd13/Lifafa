#![no_std]
//! Lifafa: send equal shares of a token (USDC) to a group with one link.
//!
//! Week 1 / step 1: only `create` is implemented. `claim` and `refund` come next.

use soroban_sdk::{
    contract, contracterror, contractevent, contractimpl, contracttype, panic_with_error, token,
    Address, Env,
};

/// Default claim window when the sender does not pick one: 24 hours.
pub const DEFAULT_EXPIRY_SECS: u64 = 24 * 60 * 60;
/// Longest claim window we allow: 7 days. Keeps storage-TTL costs predictable.
pub const MAX_EXPIRY_SECS: u64 = 7 * 24 * 60 * 60;
/// Max number of shares in one lifafa (from the SOW).
pub const MAX_SHARES: u32 = 100;

/// Stellar closes a ledger roughly every 5 seconds.
const SECS_PER_LEDGER: u64 = 5;
/// About 1 day in ledgers.
const DAY_IN_LEDGERS: u32 = 17_280;
/// Extra time the lifafa stays in storage after expiry, so the sender can still refund.
const REFUND_GRACE_LEDGERS: u32 = 7 * DAY_IN_LEDGERS;

#[contracterror]
#[derive(Copy, Clone, Debug, Eq, PartialEq, PartialOrd, Ord)]
#[repr(u32)]
pub enum Error {
    InvalidShareCount = 1,
    InvalidAmount = 2,
    InvalidExpiry = 3,
    Overflow = 4,
}

/// Everything the contract remembers about one lifafa.
#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct Lifafa {
    pub sender: Address,
    pub token: Address,
    pub amount_per_share: i128,
    pub share_count: u32,
    pub claimed_count: u32,
    /// Ledger timestamp (unix seconds) after which claims stop and refund opens.
    pub expires_at: u64,
}

/// Keys used to store data in the contract.
#[contracttype]
pub enum DataKey {
    /// Next lifafa id to hand out (instance storage).
    NextId,
    /// One lifafa, by id (persistent storage).
    Lifafa(u64),
}

/// Emitted when a lifafa is created.
#[contractevent]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct Created {
    #[topic]
    pub lifafa_id: u64,
    #[topic]
    pub sender: Address,
    pub token: Address,
    pub amount_per_share: i128,
    pub share_count: u32,
    pub expires_at: u64,
}

#[contract]
pub struct LifafaContract;

#[contractimpl]
impl LifafaContract {
    /// Lock `amount_per_share * share_count` of `token` from `sender` and return the new lifafa id.
    ///
    /// `expiry` is the claim window in seconds from now; `None` means 24 hours.
    pub fn create(
        env: Env,
        sender: Address,
        token: Address,
        amount_per_share: i128,
        share_count: u32,
        expiry: Option<u64>,
    ) -> u64 {
        // 1. Only the sender can lock their own money.
        sender.require_auth();

        // 2. Validate inputs.
        if share_count == 0 || share_count > MAX_SHARES {
            panic_with_error!(&env, Error::InvalidShareCount);
        }
        if amount_per_share <= 0 {
            panic_with_error!(&env, Error::InvalidAmount);
        }
        let window = expiry.unwrap_or(DEFAULT_EXPIRY_SECS);
        if window == 0 || window > MAX_EXPIRY_SECS {
            panic_with_error!(&env, Error::InvalidExpiry);
        }
        let total = amount_per_share
            .checked_mul(share_count as i128)
            .unwrap_or_else(|| panic_with_error!(&env, Error::Overflow));

        // 3. Pull the full amount from the sender into this contract.
        let this = env.current_contract_address();
        token::TokenClient::new(&env, &token).transfer(&sender, &this, &total);

        // 4. Save the lifafa under a fresh id.
        let id: u64 = env.storage().instance().get(&DataKey::NextId).unwrap_or(0);
        env.storage().instance().set(&DataKey::NextId, &(id + 1));

        let expires_at = env.ledger().timestamp() + window;
        let lifafa = Lifafa {
            sender: sender.clone(),
            token: token.clone(),
            amount_per_share,
            share_count,
            claimed_count: 0,
            expires_at,
        };
        let key = DataKey::Lifafa(id);
        env.storage().persistent().set(&key, &lifafa);

        // 5. Keep the data alive for the whole claim window, plus a grace period for refund.
        let live_for = (window / SECS_PER_LEDGER) as u32 + REFUND_GRACE_LEDGERS;
        env.storage().persistent().extend_ttl(&key, live_for, live_for);
        env.storage().instance().extend_ttl(live_for, live_for);

        // 6. Tell the world (the web app listens for this).
        Created {
            lifafa_id: id,
            sender,
            token,
            amount_per_share,
            share_count,
            expires_at,
        }
        .publish(&env);

        id
    }
}

mod test;
