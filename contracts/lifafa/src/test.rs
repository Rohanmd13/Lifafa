#![cfg(test)]
extern crate std;

use super::*;
use soroban_sdk::{
    testutils::{
        storage::Persistent as _, Address as _, AuthorizedFunction, Events as _, Ledger,
        MockAuth, MockAuthInvoke,
    },
    token::{StellarAssetClient, TokenClient},
    Address, Env, Event as _, IntoVal, Symbol,
};

/// Test setup: a fake USDC (Stellar Asset Contract), the Lifafa contract deployed
/// with that USDC, and a sender who owns 1,000 USDC (7 decimals, like real USDC on Stellar).
struct Setup<'a> {
    env: Env,
    contract_id: Address,
    client: LifafaContractClient<'a>,
    usdc: TokenClient<'a>,
    sender: Address,
}

const ONE_USDC: i128 = 10_000_000;
const START: u64 = 1_700_000_000;

fn setup() -> Setup<'static> {
    let env = Env::default();
    env.mock_all_auths();
    env.ledger().set_timestamp(START);

    let issuer = Address::generate(&env);
    let sac = env.register_stellar_asset_contract_v2(issuer);
    let usdc = TokenClient::new(&env, &sac.address());

    let sender = Address::generate(&env);
    StellarAssetClient::new(&env, &sac.address()).mint(&sender, &(1_000 * ONE_USDC));

    // Deploy Lifafa; the constructor fixes the token to our test USDC.
    let contract_id = env.register(LifafaContract, (sac.address(),));
    let client = LifafaContractClient::new(&env, &contract_id);

    Setup { env, contract_id, client, usdc, sender }
}

/// Our contract error, in the shape the `try_*` test functions return it.
fn err(e: Error) -> soroban_sdk::Error {
    soroban_sdk::Error::from(e)
}

/// USDC balances of the given addresses plus the contract, to prove "no money moved".
fn balances(s: &Setup, who: &[&Address]) -> std::vec::Vec<i128> {
    let mut v: std::vec::Vec<i128> = who.iter().map(|a| s.usdc.balance(a)).collect();
    v.push(s.usdc.balance(&s.contract_id));
    v
}

fn ttl(s: &Setup, key: &DataKey) -> u32 {
    s.env.as_contract(&s.contract_id, || s.env.storage().persistent().get_ttl(key))
}

// ───────────────────────── constructor / get_lifafa ─────────────────────────

#[test]
fn constructor_sets_token() {
    let s = setup();
    assert_eq!(s.client.token(), s.usdc.address);
}

#[test]
fn get_lifafa_returns_state() {
    let s = setup();
    let id = s.client.create(&s.sender, &(5 * ONE_USDC), &10, &Some(6 * 3600));
    assert_eq!(
        s.client.get_lifafa(&id),
        Lifafa {
            sender: s.sender.clone(),
            amount_per_share: 5 * ONE_USDC,
            share_count: 10,
            claimed_count: 0,
            expires_at: START + 6 * 3600,
            refunded: false,
        }
    );
}

#[test]
fn get_lifafa_unknown_id_fails() {
    let s = setup();
    assert_eq!(s.client.try_get_lifafa(&42), Err(Ok(err(Error::NotFound))));
}

// ───────────────────────────────── create ─────────────────────────────────

#[test]
fn create_locks_funds() {
    let s = setup();
    // 10 shares of 5 USDC = 50 USDC locked.
    let id = s.client.create(&s.sender, &(5 * ONE_USDC), &10, &None);
    assert_eq!(id, 0);
    assert_eq!(s.usdc.balance(&s.sender), 950 * ONE_USDC);
    assert_eq!(s.usdc.balance(&s.contract_id), 50 * ONE_USDC);
}

#[test]
fn create_requires_sender_signature() {
    let s = setup();
    let amount = 5 * ONE_USDC;
    let expiry: Option<u64> = None;
    s.client.create(&s.sender, &amount, &3, &expiry);

    // The first recorded authorization must be the sender, signing exactly this `create` call.
    let auths = s.env.auths();
    let (who, invocation) = &auths[0];
    assert_eq!(who, &s.sender);
    assert_eq!(
        invocation.function,
        AuthorizedFunction::Contract((
            s.contract_id.clone(),
            Symbol::new(&s.env, "create"),
            (s.sender.clone(), amount, 3u32, expiry).into_val(&s.env),
        ))
    );
}

#[test]
fn create_fails_without_sender_signature() {
    let s = setup();
    s.env.set_auths(&[]); // turn off the "everyone signed" mock
    assert!(s.client.try_create(&s.sender, &ONE_USDC, &1, &None).is_err());
    assert_eq!(s.usdc.balance(&s.sender), 1_000 * ONE_USDC);
}

#[test]
fn create_defaults_expiry_to_24h() {
    let s = setup();
    let id = s.client.create(&s.sender, &ONE_USDC, &1, &None);
    assert_eq!(s.client.get_lifafa(&id).expires_at, START + 24 * 3600);
}

#[test]
fn create_gives_each_lifafa_a_new_id() {
    let s = setup();
    let a = s.client.create(&s.sender, &ONE_USDC, &1, &None);
    let b = s.client.create(&s.sender, &ONE_USDC, &1, &None);
    assert_eq!((a, b), (0, 1));
}

#[test]
fn create_accepts_100_shares() {
    let s = setup();
    s.client.create(&s.sender, &ONE_USDC, &100, &None);
    assert_eq!(s.usdc.balance(&s.contract_id), 100 * ONE_USDC);
}

#[test]
fn create_rejects_bad_share_count() {
    let s = setup();
    for bad in [0u32, 101] {
        let r = s.client.try_create(&s.sender, &ONE_USDC, &bad, &None);
        assert_eq!(r, Err(Ok(err(Error::InvalidShareCount))));
    }
}

#[test]
fn create_rejects_zero_or_negative_amount() {
    let s = setup();
    for bad in [0i128, -ONE_USDC] {
        let r = s.client.try_create(&s.sender, &bad, &1, &None);
        assert_eq!(r, Err(Ok(err(Error::InvalidAmount))));
    }
}

#[test]
fn create_rejects_bad_expiry() {
    let s = setup();
    for bad in [0u64, MAX_EXPIRY_SECS + 1] {
        let r = s.client.try_create(&s.sender, &ONE_USDC, &1, &Some(bad));
        assert_eq!(r, Err(Ok(err(Error::InvalidExpiry))));
    }
}

#[test]
fn create_rejects_overflowing_total() {
    let s = setup();
    let r = s.client.try_create(&s.sender, &i128::MAX, &2, &None);
    assert_eq!(r, Err(Ok(err(Error::Overflow))));
}

#[test]
fn create_fails_if_sender_cannot_pay() {
    let s = setup();
    // 100 shares x 11 USDC = 1,100 USDC, but the sender only has 1,000.
    assert!(s.client.try_create(&s.sender, &(11 * ONE_USDC), &100, &None).is_err());
    assert_eq!(s.usdc.balance(&s.sender), 1_000 * ONE_USDC);
}

#[test]
fn create_extends_storage_past_expiry() {
    let s = setup();
    let id = s.client.create(&s.sender, &ONE_USDC, &1, &None);
    // 24h ≈ 17,280 ledgers; plus 7 days of refund grace.
    assert!(ttl(&s, &DataKey::Lifafa(id)) >= 17_280 + 7 * 17_280);
}

#[test]
fn create_emits_event() {
    let s = setup();
    s.client.create(&s.sender, &ONE_USDC, &2, &None);
    assert_eq!(
        s.env.events().all().filter_by_contract(&s.contract_id),
        [Created {
            lifafa_id: 0,
            sender: s.sender.clone(),
            amount_per_share: ONE_USDC,
            share_count: 2,
            expires_at: START + 24 * 3600,
        }
        .to_xdr(&s.env, &s.contract_id)]
    );
}

// ───────────────────────────────── claim ─────────────────────────────────

#[test]
fn claim_pays_exactly_one_share() {
    let s = setup();
    let id = s.client.create(&s.sender, &(5 * ONE_USDC), &3, &None);
    let friend = Address::generate(&s.env);

    let paid = s.client.claim(&id, &friend);

    assert_eq!(paid, 5 * ONE_USDC);
    assert_eq!(s.usdc.balance(&friend), 5 * ONE_USDC);
    assert_eq!(s.usdc.balance(&s.contract_id), 10 * ONE_USDC);
    assert_eq!(s.client.get_lifafa(&id).claimed_count, 1);
}

#[test]
fn claim_requires_claimer_signature() {
    let s = setup();
    let id = s.client.create(&s.sender, &ONE_USDC, &3, &None);
    let friend = Address::generate(&s.env);
    s.client.claim(&id, &friend);

    let auths = s.env.auths();
    let (who, invocation) = &auths[0];
    assert_eq!(who, &friend);
    assert_eq!(
        invocation.function,
        AuthorizedFunction::Contract((
            s.contract_id.clone(),
            Symbol::new(&s.env, "claim"),
            (id, friend.clone()).into_val(&s.env),
        ))
    );
}

#[test]
fn claim_without_any_signature_is_rejected() {
    let s = setup();
    let id = s.client.create(&s.sender, &ONE_USDC, &3, &None);
    let friend = Address::generate(&s.env);

    s.env.set_auths(&[]);
    assert!(s.client.try_claim(&id, &friend).is_err());
    assert_eq!(s.usdc.balance(&friend), 0);
}

#[test]
fn claim_signed_by_someone_else_is_rejected() {
    let s = setup();
    let id = s.client.create(&s.sender, &ONE_USDC, &3, &None);
    let friend = Address::generate(&s.env);
    let thief = Address::generate(&s.env);

    // The thief signs a claim that names the friend as claimer.
    let r = s
        .client
        .mock_auths(&[MockAuth {
            address: &thief,
            invoke: &MockAuthInvoke {
                contract: &s.contract_id,
                fn_name: "claim",
                args: (id, friend.clone()).into_val(&s.env),
                sub_invokes: &[],
            },
        }])
        .try_claim(&id, &friend);

    assert!(r.is_err());
    assert_eq!(s.usdc.balance(&friend), 0);
    assert_eq!(s.client.get_lifafa(&id).claimed_count, 0);
}

#[test]
fn claim_twice_from_same_address_is_rejected() {
    let s = setup();
    let id = s.client.create(&s.sender, &ONE_USDC, &3, &None);
    let friend = Address::generate(&s.env);

    s.client.claim(&id, &friend);
    assert_eq!(s.client.try_claim(&id, &friend), Err(Ok(err(Error::AlreadyClaimed))));
    assert_eq!(s.usdc.balance(&friend), ONE_USDC);
    assert_eq!(s.client.get_lifafa(&id).claimed_count, 1);
}

#[test]
fn same_address_can_claim_from_different_lifafas() {
    let s = setup();
    let a = s.client.create(&s.sender, &ONE_USDC, &3, &None);
    let b = s.client.create(&s.sender, &ONE_USDC, &3, &None);
    let friend = Address::generate(&s.env);

    s.client.claim(&a, &friend);
    s.client.claim(&b, &friend);
    assert_eq!(s.usdc.balance(&friend), 2 * ONE_USDC);
}

#[test]
fn claim_just_before_expiry_works() {
    let s = setup();
    let id = s.client.create(&s.sender, &ONE_USDC, &3, &Some(3600));
    s.env.ledger().set_timestamp(START + 3600 - 1);
    s.client.claim(&id, &Address::generate(&s.env));
}

#[test]
fn claim_at_or_after_expiry_is_rejected() {
    let s = setup();
    let id = s.client.create(&s.sender, &ONE_USDC, &3, &Some(3600));
    let friend = Address::generate(&s.env);

    for t in [START + 3600, START + 3600 + 1] {
        s.env.ledger().set_timestamp(t);
        assert_eq!(s.client.try_claim(&id, &friend), Err(Ok(err(Error::Expired))));
    }
    assert_eq!(s.usdc.balance(&friend), 0);
}

#[test]
fn claim_after_all_shares_taken_is_rejected() {
    let s = setup();
    let id = s.client.create(&s.sender, &ONE_USDC, &2, &None);
    s.client.claim(&id, &Address::generate(&s.env));
    s.client.claim(&id, &Address::generate(&s.env));

    let late = Address::generate(&s.env);
    assert_eq!(s.client.try_claim(&id, &late), Err(Ok(err(Error::AllClaimed))));
    assert_eq!(s.usdc.balance(&late), 0);
    assert_eq!(s.usdc.balance(&s.contract_id), 0);
}

#[test]
fn claim_unknown_lifafa_is_rejected() {
    let s = setup();
    let r = s.client.try_claim(&7, &Address::generate(&s.env));
    assert_eq!(r, Err(Ok(err(Error::NotFound))));
}

#[test]
fn claim_keeps_storage_alive_past_expiry() {
    let s = setup();
    let id = s.client.create(&s.sender, &ONE_USDC, &3, &None);
    let friend = Address::generate(&s.env);
    s.client.claim(&id, &friend);

    let min = 17_280 + 7 * 17_280; // 24h window + 7 days refund grace, in ledgers
    assert!(ttl(&s, &DataKey::Lifafa(id)) >= min);
    assert!(ttl(&s, &DataKey::Claimed(id, friend)) >= min);
}

#[test]
fn claim_emits_event() {
    let s = setup();
    let id = s.client.create(&s.sender, &(2 * ONE_USDC), &3, &None);
    let friend = Address::generate(&s.env);
    s.client.claim(&id, &friend);

    assert_eq!(
        s.env.events().all().filter_by_contract(&s.contract_id),
        [Claimed {
            lifafa_id: id,
            claimer: friend,
            amount: 2 * ONE_USDC,
            claimed_count: 1,
        }
        .to_xdr(&s.env, &s.contract_id)]
    );
}

#[test]
fn sender_cannot_claim_own_lifafa() {
    let s = setup();
    let id = s.client.create(&s.sender, &ONE_USDC, &3, &None);
    let before = balances(&s, &[&s.sender]);

    assert_eq!(s.client.try_claim(&id, &s.sender), Err(Ok(err(Error::SenderCannotClaim))));
    assert_eq!(balances(&s, &[&s.sender]), before);
    assert_eq!(s.client.get_lifafa(&id).claimed_count, 0);
}

// ───────────────────────────────── refund ─────────────────────────────────

/// 4 shares of 5 USDC (20 USDC locked), 1-hour window.
fn lifafa_4x5(s: &Setup) -> u64 {
    s.client.create(&s.sender, &(5 * ONE_USDC), &4, &Some(3600))
}

#[test]
fn refund_returns_unclaimed_balance_to_sender_after_some_claims() {
    let s = setup();
    let id = lifafa_4x5(&s);
    s.client.claim(&id, &Address::generate(&s.env));
    s.client.claim(&id, &Address::generate(&s.env));

    s.env.ledger().set_timestamp(START + 3600); // exactly at expiry
    let back = s.client.refund(&id);

    // 2 shares left x 5 USDC = 10 USDC back. Sender: 1000 - 20 + 10 = 990.
    assert_eq!(back, 10 * ONE_USDC);
    assert_eq!(s.usdc.balance(&s.sender), 990 * ONE_USDC);
    assert_eq!(s.usdc.balance(&s.contract_id), 0);
    assert!(s.client.get_lifafa(&id).refunded);
}

#[test]
fn refund_with_no_claims_returns_everything() {
    let s = setup();
    let id = lifafa_4x5(&s);
    s.env.ledger().set_timestamp(START + 10 * 3600);
    assert_eq!(s.client.refund(&id), 20 * ONE_USDC);
    assert_eq!(s.usdc.balance(&s.sender), 1_000 * ONE_USDC);
}

#[test]
fn refund_requires_sender_signature() {
    let s = setup();
    let id = lifafa_4x5(&s);
    s.env.ledger().set_timestamp(START + 3600);
    s.client.refund(&id);

    let auths = s.env.auths();
    let (who, invocation) = &auths[0];
    assert_eq!(who, &s.sender);
    assert_eq!(
        invocation.function,
        AuthorizedFunction::Contract((
            s.contract_id.clone(),
            Symbol::new(&s.env, "refund"),
            (id,).into_val(&s.env),
        ))
    );
}

#[test]
fn refund_before_expiry_is_rejected() {
    let s = setup();
    let id = lifafa_4x5(&s);
    let before = balances(&s, &[&s.sender]);

    s.env.ledger().set_timestamp(START + 3600 - 1);
    assert_eq!(s.client.try_refund(&id), Err(Ok(err(Error::RefundTooEarly))));
    assert_eq!(balances(&s, &[&s.sender]), before);
    assert!(!s.client.get_lifafa(&id).refunded);
}

#[test]
fn refund_signed_by_someone_else_is_rejected() {
    let s = setup();
    let id = lifafa_4x5(&s);
    let thief = Address::generate(&s.env);
    s.env.ledger().set_timestamp(START + 3600);
    let before = balances(&s, &[&s.sender, &thief]);

    let r = s
        .client
        .mock_auths(&[MockAuth {
            address: &thief,
            invoke: &MockAuthInvoke {
                contract: &s.contract_id,
                fn_name: "refund",
                args: (id,).into_val(&s.env),
                sub_invokes: &[],
            },
        }])
        .try_refund(&id);

    assert!(r.is_err());
    assert_eq!(balances(&s, &[&s.sender, &thief]), before);
    assert!(!s.client.get_lifafa(&id).refunded);
}

#[test]
fn refund_without_any_signature_is_rejected() {
    let s = setup();
    let id = lifafa_4x5(&s);
    s.env.ledger().set_timestamp(START + 3600);
    let before = balances(&s, &[&s.sender]);

    s.env.set_auths(&[]);
    assert!(s.client.try_refund(&id).is_err());
    assert_eq!(balances(&s, &[&s.sender]), before);
}

#[test]
fn refund_twice_is_rejected() {
    let s = setup();
    let id = lifafa_4x5(&s);
    s.env.ledger().set_timestamp(START + 3600);
    s.client.refund(&id);
    let before = balances(&s, &[&s.sender]);

    assert_eq!(s.client.try_refund(&id), Err(Ok(err(Error::AlreadyRefunded))));
    assert_eq!(balances(&s, &[&s.sender]), before);
}

#[test]
fn refund_after_all_shares_claimed_is_rejected() {
    let s = setup();
    let id = lifafa_4x5(&s);
    for _ in 0..4 {
        s.client.claim(&id, &Address::generate(&s.env));
    }
    s.env.ledger().set_timestamp(START + 3600);
    let before = balances(&s, &[&s.sender]);

    assert_eq!(s.client.try_refund(&id), Err(Ok(err(Error::NothingToRefund))));
    assert_eq!(balances(&s, &[&s.sender]), before);
    assert!(!s.client.get_lifafa(&id).refunded);
}

#[test]
fn refund_unknown_lifafa_is_rejected() {
    let s = setup();
    assert_eq!(s.client.try_refund(&9), Err(Ok(err(Error::NotFound))));
}

#[test]
fn refund_only_touches_its_own_lifafa() {
    let s = setup();
    let a = lifafa_4x5(&s);
    let _b = lifafa_4x5(&s);
    s.env.ledger().set_timestamp(START + 3600);

    s.client.refund(&a);
    // Lifafa b's 20 USDC is still locked in the contract.
    assert_eq!(s.usdc.balance(&s.contract_id), 20 * ONE_USDC);
}

#[test]
fn refund_emits_event() {
    let s = setup();
    let id = lifafa_4x5(&s);
    s.client.claim(&id, &Address::generate(&s.env));
    s.env.ledger().set_timestamp(START + 3600);
    s.client.refund(&id);

    assert_eq!(
        s.env.events().all().filter_by_contract(&s.contract_id),
        [Refunded {
            lifafa_id: id,
            sender: s.sender.clone(),
            amount: 15 * ONE_USDC,
        }
        .to_xdr(&s.env, &s.contract_id)]
    );
}
