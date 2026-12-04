#![no_std]
//! Lifafa: send equal shares of a token (USDC) to a group with one link.
//!
//! The token is fixed once at deploy time (`__constructor`). There is no admin,
//! no upgrade function and no fee logic.
//!
//! Functions: `create`, `claim`, `refund`, `get_lifafa`, `token`.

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
/// Extra time a lifafa stays in storage after expiry, so the sender can still refund.
const REFUND_GRACE_LEDGERS: u32 = 7 * DAY_IN_LEDGERS;

#[contracterror]
#[derive(Copy, Clone, Debug, Eq, PartialEq, PartialOrd, Ord)]
#[repr(u32)]
pub enum Error {
    InvalidShareCount = 1,
    InvalidAmount = 2,
    InvalidExpiry = 3,
    Overflow = 4,
    NotFound = 5,
    Expired = 6,
    AllClaimed = 7,
    AlreadyClaimed = 8,
    SenderCannotClaim = 9,
    RefundTooEarly = 10,
    AlreadyRefunded = 11,
    NothingToRefund = 12,
}

/// Everything the contract remembers about one lifafa.
#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct Lifafa {
    pub sender: Address,
    pub amount_per_share: i128,
    pub share_count: u32,
    pub claimed_count: u32,
    /// Ledger timestamp (unix seconds) at which claims stop and refund opens.
    pub expires_at: u64,
    /// True once the sender has taken back the unclaimed balance.
    pub refunded: bool,
}

/// Keys used to store data in the contract.
#[contracttype]
pub enum DataKey {
    /// The token (USDC) address, set once by the constructor (instance storage).
    Token,
    /// Next lifafa id to hand out (instance storage).
    NextId,
    /// One lifafa, by id (persistent storage).
    Lifafa(u64),
    /// Marker that this address already claimed from this lifafa (persistent storage).
    Claimed(u64, Address),
}

/// Emitted when a lifafa is created.
#[contractevent]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct Created {
    #[topic]
    pub lifafa_id: u64,
    #[topic]
    pub sender: Address,
    pub amount_per_share: i128,
    pub share_count: u32,
    pub expires_at: u64,
}

/// Emitted when someone claims a share.
#[contractevent]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct Claimed {
    #[topic]
    pub lifafa_id: u64,
    #[topic]
    pub claimer: Address,
    pub amount: i128,
    /// How many shares have been claimed so far, including this one.
    pub claimed_count: u32,
}

/// Emitted when the sender takes back the unclaimed balance.
#[contractevent]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct Refunded {
    #[topic]
    pub lifafa_id: u64,
    #[topic]
    pub sender: Address,
    pub amount: i128,
}

#[contract]
pub struct LifafaContract;

#[contractimpl]
impl LifafaContract {
    /// Runs once, at deploy time. Fixes which token this contract uses forever.
    pub fn __constructor(env: Env, token: Address) {
        env.storage().instance().set(&DataKey::Token, &token);
    }

    /// The token (USDC) address this contract was deployed with.
    pub fn token(env: Env) -> Address {
        token_address(&env)
    }

    /// Lock `amount_per_share * share_count` of the token from `sender` and return the new lifafa id.
    ///
    /// `expiry` is the claim window in seconds from now; `None` means 24 hours.
    pub fn create(
        env: Env,
        sender: Address,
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
        token::TokenClient::new(&env, &token_address(&env)).transfer(&sender, &this, &total);

        // 4. Save the lifafa under a fresh id.
        let id: u64 = env.storage().instance().get(&DataKey::NextId).unwrap_or(0);
        env.storage().instance().set(&DataKey::NextId, &(id + 1));

        let expires_at = env.ledger().timestamp() + window;
        let lifafa = Lifafa {
            sender: sender.clone(),
            amount_per_share,
            share_count,
            claimed_count: 0,
            expires_at,
            refunded: false,
        };
        let key = DataKey::Lifafa(id);
        env.storage().persistent().set(&key, &lifafa);

        // 5. Keep the data alive for the whole claim window, plus a grace period for refund.
        keep_alive(&env, &key, expires_at);

        // 6. Tell the world (the web app listens for this).
        Created {
            lifafa_id: id,
            sender,
            amount_per_share,
            share_count,
            expires_at,
        }
        .publish(&env);

        id
    }

    /// Claim one share of lifafa `lifafa_id` for `claimer`. Returns the amount paid.
    pub fn claim(env: Env, lifafa_id: u64, claimer: Address) -> i128 {
        // 1. The claimer must sign: nobody can claim on someone else's behalf.
        claimer.require_auth();

        // 2. Load the lifafa and check the rules.
        let key = DataKey::Lifafa(lifafa_id);
        let mut lifafa = load(&env, lifafa_id);

        if claimer == lifafa.sender {
            panic_with_error!(&env, Error::SenderCannotClaim);
        }
        if env.ledger().timestamp() >= lifafa.expires_at {
            panic_with_error!(&env, Error::Expired);
        }
        if lifafa.claimed_count >= lifafa.share_count {
            panic_with_error!(&env, Error::AllClaimed);
        }
        let claimed_key = DataKey::Claimed(lifafa_id, claimer.clone());
        if env.storage().persistent().has(&claimed_key) {
            panic_with_error!(&env, Error::AlreadyClaimed);
        }

        // 3. Record the claim first, then pay.
        lifafa.claimed_count += 1;
        env.storage().persistent().set(&key, &lifafa);
        env.storage().persistent().set(&claimed_key, &true);

        // 4. Keep both entries alive until expiry + refund grace.
        keep_alive(&env, &key, lifafa.expires_at);
        keep_alive(&env, &claimed_key, lifafa.expires_at);

        // 5. Pay exactly one share from the contract to the claimer.
        let amount = lifafa.amount_per_share;
        token::TokenClient::new(&env, &token_address(&env)).transfer(
            &env.current_contract_address(),
            &claimer,
            &amount,
        );

        Claimed {
            lifafa_id,
            claimer,
            amount,
            claimed_count: lifafa.claimed_count,
        }
        .publish(&env);

        amount
    }

    /// After expiry, send the unclaimed balance back to the original sender. Returns the amount.
    ///
    /// There is deliberately no recipient parameter: the money can only go to the saved sender.
    pub fn refund(env: Env, lifafa_id: u64) -> i128 {
        let key = DataKey::Lifafa(lifafa_id);
        let mut lifafa = load(&env, lifafa_id);

        // 1. Only the original sender can trigger their refund.
        lifafa.sender.require_auth();

        // 2. Check the rules.
        if env.ledger().timestamp() < lifafa.expires_at {
            panic_with_error!(&env, Error::RefundTooEarly);
        }
        if lifafa.refunded {
            panic_with_error!(&env, Error::AlreadyRefunded);
        }
        let shares_left = lifafa.share_count - lifafa.claimed_count;
        if shares_left == 0 {
            panic_with_error!(&env, Error::NothingToRefund);
        }
        // Cannot overflow: it is at most the total that `create` already computed.
        let amount = lifafa.amount_per_share * shares_left as i128;

        // 3. Mark as refunded first, then pay.
        lifafa.refunded = true;
        env.storage().persistent().set(&key, &lifafa);

        token::TokenClient::new(&env, &token_address(&env)).transfer(
            &env.current_contract_address(),
            &lifafa.sender,
            &amount,
        );

        Refunded {
            lifafa_id,
            sender: lifafa.sender,
            amount,
        }
        .publish(&env);

        amount
    }

    /// Read-only: the current state of a lifafa (used by the web app).
    pub fn get_lifafa(env: Env, lifafa_id: u64) -> Lifafa {
        load(&env, lifafa_id)
    }
}

fn token_address(env: &Env) -> Address {
    env.storage().instance().get(&DataKey::Token).unwrap()
}

fn load(env: &Env, lifafa_id: u64) -> Lifafa {
    env.storage()
        .persistent()
        .get(&DataKey::Lifafa(lifafa_id))
        .unwrap_or_else(|| panic_with_error!(env, Error::NotFound))
}

/// Extend the TTL of `key` (and the contract instance) so it lives until
/// `expires_at` plus the refund grace period.
fn keep_alive(env: &Env, key: &DataKey, expires_at: u64) {
    let secs_left = expires_at.saturating_sub(env.ledger().timestamp());
    let live_for = (secs_left / SECS_PER_LEDGER) as u32 + REFUND_GRACE_LEDGERS;
    env.storage().persistent().extend_ttl(key, live_for, live_for);
    env.storage().instance().extend_ttl(live_for, live_for);
}

mod test;
