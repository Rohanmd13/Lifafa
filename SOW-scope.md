# Lifafa – Approved SOW scope (source of truth)

Copied from the approved Instawards SOW (submitted 9 Nov 2026). Contact details left out on purpose, because this repo is public.
Builder: Rohan M D. Network: **testnet only**.

## Deliverable 1 – Lifafa contract on Soroban (testnet)
A Soroban/Rust contract with three functions:
- **create:** the sender sets the amount per envelope, the number of envelopes (up to 100) and the expiry (24 hours by default). The sender signs the call, and the contract pulls the total in test USDC through the Stellar Asset Contract (SAC).
- **claim:** any wallet claims one equal share, authorised with Soroban's built-in `require_auth`. One claim per address. Claims stop when the envelopes run out or the lifafa expires.
- **refund:** after expiry, the remaining balance can only be paid to the original sender. **The sender triggers it from the app with "Take back".**
- No admin key, no upgrade function, no fee logic. Storage TTL is extended to cover each claim window. Every create, claim and refund emits an event. Unit tests cover every function.

## Deliverable 2 – Claim web app with passkey wallets and sponsored fees
- **Create page:** amount, count, expiry, **festival cover**, one shareable link.
- **Claim page:** opens straight from a **WhatsApp or Telegram** link and claims in **two taps**.
- **Key custody:** new users get a passkey smart wallet through Smart Account Kit (on OpenZeppelin's audited smart account). The WebAuthn (secp256r1) key is created and kept in the device's secure hardware. Existing users connect Freighter, xBull or LOBSTR through Stellar Wallets Kit. **Lifafa runs no backend and holds no signing keys.**
- **Fee sponsorship:** wallet creation and claims are submitted through the **OpenZeppelin Relayer (Stellar Channels testnet instance)**, which wraps the user-signed transaction in a native fee bump. The relayer pays fees only and cannot change the signed authorization. **If it is unavailable, classic-wallet users pay their own fee.**
- Lifafa state is read from the contract through Stellar RPC. No database, no personal data.
- Budget line also lists the **USDC trustline prompt** (classic wallets).

## Deliverable 3 – Adversarial testing and end-to-end testnet validation
- Automated tests that try each of these, and every one must be rejected: a repeat claim from the same address, a claim after expiry, a claim after the envelopes run out, a claim without the claimer's signature, a refund before expiry, and a refund to anyone other than the sender.
- End-to-end testnet runs of **create → share → claim → refund** on **Android and iPhone** browsers, with **passkey and classic** wallets, including **a fee-sponsored claim and the self-paid fallback**.
- The public testnet app, deployed so the Ambassador Chapter Lead can try every step.

## Out of scope (do not build)
Security audit, mainnet / real USDC, INR cash-out (SEP-24), sender-approval mode, Telegram bot, claim history with INR values. Pilots, user acquisition, hosting and fees are not grant-funded.

## Evidence required
| Deliverable | Evidence |
|---|---|
| 1 | Public GitHub repo with contract + unit tests; testnet contract address as an explorer link; tx hashes for a create, a claim and a refund. |
| 2 | Live testnet app link; **step-by-step screenshots of a first-time user claiming from a WhatsApp link with a fingerprint**; **tx hash of a fee-sponsored claim**. |
| 3 | Adversarial test suite in the repo; **short screen recording of every test passing**; tx hashes from the end-to-end runs. |
