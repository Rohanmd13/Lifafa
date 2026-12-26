# Lifafa — project rules for Claude Code

Lifafa lets someone send money to a whole WhatsApp/Telegram group as one link.
The sender locks USDC in a Soroban contract; the first N wallets to claim each get
one equal share; whatever is left goes back to the sender after expiry.

Builder: Rohan M D (GitHub: Rohanmd13). Use "Rohan M D" as the author name everywhere.
Rohan is a beginner at Rust and Soroban: explain each step simply, and give exact
PowerShell commands (Windows) when he must run something himself.

## Source of truth: `SOW-scope.md`
The approved SOW scope is in `SOW-scope.md` at the repo root. Read it before planning any feature.
This file is only a summary: if anything here differs from `SOW-scope.md`, `SOW-scope.md` wins.
Points the summary below used to miss: "Take back" (sender's refund from the app) is Deliverable 1;
fee sponsorship goes through the OpenZeppelin Relayer (Stellar Channels testnet instance) with NO
server of ours, and the SOW fallback is "classic-wallet users pay their own fee"; claim links must open
from WhatsApp AND Telegram; Deliverable 2/3 evidence includes screenshots and a screen recording.

## Hard rules (from the approved Instawards SOW — do not change without asking)
- TESTNET ONLY. Never deploy to mainnet, never use real funds or mainnet keys.
- Contract has NO admin key, NO upgrade function, NO fee logic.
- Shares are always EQUAL and set by the sender. No random amounts (it is a gift, not a lottery).
- Lifafa runs no backend, holds no signing keys, stores no personal data (no names, phones, chat info).
- Do not add features outside the SOW (no Telegram bot, no INR cash-out, no sender-approval mode) — those
  are later phases.
- One approved extra beyond the SOW (Rohan, 2026-12-26): a simple sent/received history at `/dashboard`, read
  from the contract. Still out: INR values and any ₹50,000 reminder. Amounts and statuses are only shown when
  read from the chain; the greeting is never saved.

## Deliverable 1 — Soroban contract (Week 1)
Functions:
- `create(sender, token, amount_per_share, share_count, expiry)` — sender signs (`require_auth`);
  share_count 1..=100; expiry default 24h; contract pulls `amount_per_share * share_count`
  from sender via the Stellar Asset Contract (token client `transfer`).
- `claim(lifafa_id, claimer)` — claimer signs (`require_auth`); one claim per address;
  rejected after expiry or when shares run out; pays exactly one share.
- `refund(lifafa_id)` — only after expiry; remaining balance goes ONLY to the original sender.
Also: extend storage TTL to cover each claim window; emit an event on create, claim, refund;
unit tests for every function.

Toolchain: Rust >= 1.84, target `wasm32v1-none`, Stellar CLI, latest `soroban-sdk`.
In unit tests, use a test Stellar Asset Contract (`env.register_stellar_asset_contract_v2`)
as the token.

## Deliverable 2 — claim web app (Weeks 2–3)
Create page + claim page (opens from WhatsApp/Telegram link, claim in two taps).
Passkey smart wallets via Smart Account Kit; classic wallets (Freighter, xBull, LOBSTR) via
Stellar Wallets Kit; USDC trustline prompt; festival covers.
Build order: core create/claim with classic wallets FIRST, then passkeys, then fee sponsorship
via OpenZeppelin Relayer (Stellar Channels testnet) with a self-paid fallback LAST.
State is read from the contract via Stellar RPC. Static site, no database.

## Deliverable 3 — misuse tests + end-to-end (Weeks 3–4)
Tests that must all be REJECTED: repeat claim from same address, claim after expiry,
claim after shares run out, claim without claimer signature, refund before expiry,
refund to anyone other than the sender.
Then full create → share → claim → refund runs on testnet (Android + iPhone, both wallet types),
and a public testnet app.

## Evidence to keep as we go (needed on Day 30)
Save every testnet contract address and transaction hash (create, claim, refund,
fee-sponsored claim) in `EVIDENCE.md` at the repo root, with a Stellar explorer link for each.

## Working style
- Small steps. After each step, run `cargo test` (contract) or the app's tests, and show the result.
- Commit after each working step with a clear message.
- Never commit secret keys, `.env` files or seed phrases.

## Newest status (2026-12-26)
`ui-polish` was merged and is live (`7e125b4`); Rohan's phone checks passed and Vercel Analytics is on. Branch `final-fixes` followed.
Design v2 (`design/lifafa-v2`): dashboard at `/dashboard` (Overview, Send, Sent, Received), 3D pictures
(`npm run art`, then `npm run brand`), loading outlines (`web/src/outlines.ts`). The create form is in the Send tab.
- Old lifafas: `web/src/history.ts` counts archived records too (RPC returns them with `liveUntilLedgerSeq` 0; checked
  against `get_lifafa` for 0-3 and 7-9). Never filter on `liveUntilLedgerSeq`: that hid money the sender can take back.
  No record from RPC: `get_lifafa`, newest first, at most 20. "Older lifafas may not appear here" only if a read failed.
- Chat previews are `web/public/og/<cover>-2.png`: everything inside the middle 630 × 630, no words. If they change again, use a
  new number (`ogPicture` in `web/linkPreview.ts`) and keep the old files, because chat apps remember pictures by address.
- Every push to `main` goes live. Release and rollback steps: `docs/RELEASE-CHECKLIST.md`.
The sections below are older history.

## Current status (end of 2026-12-15 session; see "NEXT SESSION" below)
Passkey work for Deliverable 2, testnet only, live at https://lifafa-orcin.vercel.app (fixed production
address; passkeys only work there, never on preview links):
- Step 1 done `01fab52`: Smart Account Kit 0.11.1 + testnet config (indexer OFF).
- Step 2 done `1d53010`: TEMPORARY in-browser Friendbot fee payer (`web/src/tempFeePayer.ts`).
- Step 3 done `3fdea57` (+ `d01d759` virtual-authenticator browser test): create / reconnect passkey wallet.
- Step 4 done `f031cdb`: "Claim my share" with the passkey wallet. Android phone claim verified (EVIDENCE.md).
- Step 5 done `053223a`: find the wallet again from the passkey after browser data is cleared
  (`web/src/walletRecovery.ts`, public chain data only, no indexer, no server).

Step 7 pre-check (OpenZeppelin Stellar Channels, testnet `https://channels.openzeppelin.com/testnet/`):
browser calls are allowed (CORS OK on preflight and on authorised replies, for our site and localhost);
testnet keys come from `/testnet/gen`. Request: `POST /` with `Authorization: Bearer <key>`, body
`{"params":{"xdr":...}}` (fee bump of a user-signed tx: classic wallets) or `{"params":{"func":...,"auth":[...]}}`
(service builds the tx: passkey deploys and claims). NOT yet proven: that it accepts a passkey wallet
deploy and our Lifafa `claim`. Do one real submission of each first and report before building.
- Use ONE project testnet API key (fetched once, kept as a public testnet-only value), NOT a new key per
  visitor, to respect Channels' fair-use policy. Never a mainnet key.
- No server of ours. SOW fallback = classic-wallet users pay their own fee; the Friendbot fee payer is
  only an EXTRA testnet fallback for passkey wallets.

Resolved: wallet `CCHZF…DRKQ` was Rohan's automated browser test (confirmed 2026-12-15).
- Step 6 (2026-12-15): phone checks on lifafa 5 (3 × 1 USDC, `lifafa-dev`, expires 2026-12-15 19:48 UTC) in
  EVIDENCE.md. iPhone Telegram in-app browser blocks passkeys → in-app note + Copy link / Open in Chrome +
  `?debug=1` line (`web/src/browserCheck.ts`, `web/src/debugLine.ts`). The user agent check did NOT catch
  iPhone Telegram, so a 2nd fix also treats a NotAllowedError under 1.5 s on iPhone as "blocked"
  (prompt timing in `passkeyWallet.ts`); debug line shows the build commit. Waiting: iPhone Telegram re-check.
- Step 7A done (2026-12-15): Channels testnet accepts a passkey wallet creation AND our Lifafa `claim`
  (`{"params":{"func","auth"}}`), fee-bumped and paid by Channels fund account `GCNJB6…35CN` (EVIDENCE.md
  "Step 7A"). Client: `web/src/channelsRelayer.ts` (kit 0.11.1's RelayerClient sends no key / no `params`).
  Key: `VITE_CHANNELS_API_KEY` in git-ignored `web/.env.local` only. Live app NOT switched yet (that is 7B).
  Lifafa 6 (5 × 1 USDC, `lifafa-dev`, expires 2026-12-15 20:46:48 UTC): 2 of 5 claimed.
- Step 7B built (2026-12-15, `web/src/feeSponsor.ts`): passkey create/claim → Channels, TESTNET-ONLY
  Friendbot backup; classic claim → Channels fee bump of the user-signed tx (Channels needs ≤ 60 s window
  AND fee = resource fee, so no inclusion fee), else an EXPLAINED 2nd signature, self-paid. `?sponsor=off`
  turns the sponsor off per page. Proven on testnet with lifafas 7–9 (EVIDENCE.md "Step 7B").
  `lifafa-dev` has 7 test USDC (moved back from claimer-1/claimer-2: txs 248af2a5…, 38452270…).
  Committed as `e9ac52d` (Rohan pushes it himself; check `git status` for "ahead").

NEXT SESSION (end of 2026-12-15): start here. Nothing new until these are done.
- Step 7B phone/browser checks: 3 test claims on lifafa 6 (3 shares left, closes 2026-12-15 20:46:48 UTC =
  16 Dec 02:16 IST). Each claim needs a different wallet (one claim per address).
  1. Passkey claim on Rohan's phone from a WhatsApp link with a BRAND-NEW wallet → expect "Network fee paid by
     Lifafa's sponsor".
  2. Sponsored classic-wallet claim: `https://lifafa-orcin.vercel.app/l/6?debug=1` → one signature, sponsor pays,
     debug line `Sponsor: on`.
  3. Self-paid classic-wallet claim: `https://lifafa-orcin.vercel.app/l/6?sponsor=off&debug=1` → "You paid the
     network fee (~0.0064 XLM)", debug line `Sponsor: off`.
  Then: confirm each fee payer on chain and add the 3 claims to EVIDENCE.md "Step 7B".
  If lifafa 6 has expired first, make a new 3-share test lifafa from `lifafa-dev` (7 test USDC).
- Step 6 still open: waiting for Rohan's iPhone Telegram re-check on build `7aaa0a3` or newer (`?debug=1`
  screenshot showing the Build line).
- Step 5 question still open (below): which button Rohan tapped in the Android re-check.
Open item (step 5 re-check FAILED on Android): after clearing Chrome site data, a NEW wallet was made instead
of reopening `CDO5D…NQR77`. Find out which button Rohan tapped ("Claim with fingerprint" always makes a new
wallet when the browser has no record) and agree a fix with him before changing anything.

Lifafa 4 (test lifafa, sender `lifafa-dev`): 4 of 5 shares claimed, expires 1797198927 (~2026-12-13 21:55 UTC).

Remaining order:
6. iPhone Safari check + opening the claim link from Telegram's in-app browser (Android and iPhone).
7. Fee sponsorship via OZ Channels testnet (pre-check above; real submissions first).
8. "Take back" button for the sender (Deliverable 1, SOW).
9. Festival covers on the create page and claim page.
10. Check or build the USDC trustline prompt for classic wallets.
Then: evidence checklist mapping every evidence item in `SOW-scope.md` (repo root) to what we have
and what is missing.
