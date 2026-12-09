# Lifafa web app (Deliverable 2)

Static web app for Lifafa. **Stellar testnet only.** No backend, no database, no keys stored.
Author: Rohan M D.

Stack: Vite + plain TypeScript. One `index.html` with simple path routing:

| Path | Page |
|---|---|
| `/` | Create page (sender locks USDC, gets a share link) |
| `/l/<id>` | Claim page for lifafa `<id>` |

When hosted, the static host needs one rule: send every path to `index.html`.

## Contract bindings

`packages/lifafa` is generated from the live testnet contract. Do not edit it by hand.
If the contract changes, regenerate and rebuild:

```powershell
npm run bindings:generate
npm run bindings:build
```

Note: when the contract rejects a call, the bindings' `tx.result` does **not** throw; it returns
an empty error object. `src/lifafa.ts` checks the simulation first and throws the real contract
error (e.g. `Error(Contract, #5)` = `NotFound`).

Colours live in CSS variables at the top of `src/style.css`; change them there to apply the brand.

## Run it (Windows PowerShell)

```powershell
cd C:\dev\lifafa\web
npm run bindings:build   # first time only: build the contract bindings (web\packages\lifafa)
npm install               # first time only
npm test                  # unit tests + a read-only testnet check (needs internet)
npm run dev      # open http://localhost:5173
npm run build    # production files in web\dist
```

## Plan

Part 1: create page (classic wallets only)
1. [x] Scaffold Vite + TS app, path router, tests
2. [x] TypeScript bindings from the live contract (`stellar contract bindings typescript`)
3. [x] Wallet connect via Stellar Wallets Kit: Freighter, xBull, LOBSTR (testnet).
       If LOBSTR cannot sign on testnet: no workaround; note it in EVIDENCE.md, keep it in the list.
4. [x] Create form: amount per share, share count (1–100), expiry; sign, submit, show `/l/<id>` link
5. [x] Real testnet create from the browser, recorded in EVIDENCE.md

Later:
- Claim page at `/l/<id>` (with USDC trustline prompt for claimers)
- Sender's "Take back" button (calls `refund` after expiry)
- Festival covers
- Passkey smart wallets (Smart Account Kit)
- Fee sponsorship (OpenZeppelin Relayer, self-paid fallback)
- Smaller bundle: the kit uses stellar-sdk 17 and the bindings use 16, so two copies ship today
- Replace the placeholder favicon (`public/favicon.svg`) with the brand icon

## Wallet notes
- Freighter is now called **Varial** in Stellar Wallets Kit 2.x (module `modules/varial`).
- Freighter/Varial can report its network, so the page warns if it is not on Testnet.
- xBull cannot report its network but signs with the Testnet passphrase we pass.
- LOBSTR ignores the passphrase and cannot report its network; see EVIDENCE.md.
- The kit remembers the connected **public** address in this browser's localStorage (no keys).
