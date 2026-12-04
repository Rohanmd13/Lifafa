#![cfg(test)]
extern crate std;

use super::*;
use soroban_sdk::{
    testutils::{storage::Persistent as _, Address as _, AuthorizedFunction, Events as _, Ledger},
    token::{StellarAssetClient, TokenClient},
    Address, Env, Event as _, IntoVal, Symbol,
};

/// Test setup: a fake USDC (Stellar Asset Contract), the Lifafa contract,
/// and a sender who owns 1,000 USDC (7 decimals, like real USDC on Stellar).
struct Setup<'a> {
    env: Env,
    contract_id: Address,
    client: LifafaContractClient<'a>,
    usdc: TokenClient<'a>,
    sender: Address,
}

const ONE_USDC: i128 = 10_000_000;

fn setup() -> Setup<'static> {
    let env = Env::default();
    env.mock_all_auths();
    env.ledger().set_timestamp(1_700_000_000);

    let issuer = Address::generate(&env);
    let sac = env.register_stellar_asset_contract_v2(issuer);
    let usdc = TokenClient::new(&env, &sac.address());

    let sender = Address::generate(&env);
    StellarAssetClient::new(&env, &sac.address()).mint(&sender, &(1_000 * ONE_USDC));

    let contract_id = env.register(LifafaContract, ());
    let client = LifafaContractClient::new(&env, &contract_id);

    Setup { env, contract_id, client, usdc, sender }
}

/// Read a stored lifafa straight from contract storage (no getter function yet).
fn stored(s: &Setup, id: u64) -> Lifafa {
    s.env.as_contract(&s.contract_id, || {
        s.env.storage().persistent().get(&DataKey::Lifafa(id)).unwrap()
    })
}

#[test]
fn create_locks_funds_and_stores_lifafa() {
    let s = setup();

    // 10 shares of 5 USDC = 50 USDC locked, 6-hour window.
    let id = s.client.create(&s.sender, &s.usdc.address, &(5 * ONE_USDC), &10, &Some(6 * 3600));

    assert_eq!(id, 0);
    assert_eq!(s.usdc.balance(&s.sender), 950 * ONE_USDC);
    assert_eq!(s.usdc.balance(&s.contract_id), 50 * ONE_USDC);

    let l = stored(&s, id);
    assert_eq!(l.sender, s.sender);
    assert_eq!(l.token, s.usdc.address);
    assert_eq!(l.amount_per_share, 5 * ONE_USDC);
    assert_eq!(l.share_count, 10);
    assert_eq!(l.claimed_count, 0);
    assert_eq!(l.expires_at, 1_700_000_000 + 6 * 3600);
}

#[test]
fn create_requires_sender_signature() {
    let s = setup();
    let amount = 5 * ONE_USDC;
    let expiry: Option<u64> = None;
    s.client.create(&s.sender, &s.usdc.address, &amount, &3, &expiry);

    // The first recorded authorization must be the sender, signing exactly this `create` call.
    let auths = s.env.auths();
    let (who, invocation) = &auths[0];
    assert_eq!(who, &s.sender);
    assert_eq!(
        invocation.function,
        AuthorizedFunction::Contract((
            s.contract_id.clone(),
            Symbol::new(&s.env, "create"),
            (s.sender.clone(), s.usdc.address.clone(), amount, 3u32, expiry).into_val(&s.env),
        ))
    );
}

#[test]
#[should_panic]
fn create_fails_without_sender_signature() {
    let s = setup();
    s.env.set_auths(&[]); // turn off the "everyone signed" mock
    s.client.create(&s.sender, &s.usdc.address, &ONE_USDC, &1, &None);
}

#[test]
fn create_defaults_expiry_to_24h() {
    let s = setup();
    let id = s.client.create(&s.sender, &s.usdc.address, &ONE_USDC, &1, &None);
    assert_eq!(stored(&s, id).expires_at, 1_700_000_000 + 24 * 3600);
}

#[test]
fn create_gives_each_lifafa_a_new_id() {
    let s = setup();
    let a = s.client.create(&s.sender, &s.usdc.address, &ONE_USDC, &1, &None);
    let b = s.client.create(&s.sender, &s.usdc.address, &ONE_USDC, &1, &None);
    assert_eq!((a, b), (0, 1));
}

#[test]
fn create_accepts_100_shares() {
    let s = setup();
    s.client.create(&s.sender, &s.usdc.address, &ONE_USDC, &100, &None);
    assert_eq!(s.usdc.balance(&s.contract_id), 100 * ONE_USDC);
}

#[test]
fn create_rejects_bad_share_count() {
    let s = setup();
    for bad in [0u32, 101] {
        let r = s.client.try_create(&s.sender, &s.usdc.address, &ONE_USDC, &bad, &None);
        assert_eq!(r, Err(Ok(soroban_sdk::Error::from(Error::InvalidShareCount))));
    }
}

#[test]
fn create_rejects_zero_or_negative_amount() {
    let s = setup();
    for bad in [0i128, -ONE_USDC] {
        let r = s.client.try_create(&s.sender, &s.usdc.address, &bad, &1, &None);
        assert_eq!(r, Err(Ok(soroban_sdk::Error::from(Error::InvalidAmount))));
    }
}

#[test]
fn create_rejects_bad_expiry() {
    let s = setup();
    for bad in [0u64, MAX_EXPIRY_SECS + 1] {
        let r = s.client.try_create(&s.sender, &s.usdc.address, &ONE_USDC, &1, &Some(bad));
        assert_eq!(r, Err(Ok(soroban_sdk::Error::from(Error::InvalidExpiry))));
    }
}

#[test]
fn create_rejects_overflowing_total() {
    let s = setup();
    let r = s.client.try_create(&s.sender, &s.usdc.address, &i128::MAX, &2, &None);
    assert_eq!(r, Err(Ok(soroban_sdk::Error::from(Error::Overflow))));
}

#[test]
fn create_fails_if_sender_cannot_pay() {
    let s = setup();
    // 100 shares x 11 USDC = 1,100 USDC, but the sender only has 1,000.
    let r = s.client.try_create(&s.sender, &s.usdc.address, &(11 * ONE_USDC), &100, &None);
    assert!(r.is_err());
    assert_eq!(s.usdc.balance(&s.sender), 1_000 * ONE_USDC);
}

#[test]
fn create_extends_storage_past_expiry() {
    let s = setup();
    let id = s.client.create(&s.sender, &s.usdc.address, &ONE_USDC, &1, &None);
    let ttl = s.env.as_contract(&s.contract_id, || {
        s.env.storage().persistent().get_ttl(&DataKey::Lifafa(id))
    });
    // 24h ≈ 17,280 ledgers; plus 7 days of refund grace.
    assert!(ttl >= 17_280 + 7 * 17_280);
}

#[test]
fn create_emits_event() {
    let s = setup();
    s.client.create(&s.sender, &s.usdc.address, &ONE_USDC, &2, &None);
    let ours = s.env.events().all().filter_by_contract(&s.contract_id);
    assert_eq!(
        ours,
        [Created {
            lifafa_id: 0,
            sender: s.sender.clone(),
            token: s.usdc.address.clone(),
            amount_per_share: ONE_USDC,
            share_count: 2,
            expires_at: 1_700_000_000 + 24 * 3600,
        }
        .to_xdr(&s.env, &s.contract_id)]
    );
}
