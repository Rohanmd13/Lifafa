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
3. [ ] Wallet connect via Stellar Wallets Kit: Freighter, xBull, LOBSTR (testnet).
       If LOBSTR cannot sign on testnet: no workaround; note it in EVIDENCE.md, keep it in the list.
4. [ ] Create form: amount per share, share count (1–100), expiry; sign, submit, show `/l/<id>` link
5. [ ] Real testnet create from the browser, recorded in EVIDENCE.md

Later:
- Claim page at `/l/<id>` (with USDC trustline prompt for claimers)
- Sender's "Take back" button (calls `refund` after expiry)
- Festival covers
- Passkey smart wallets (Smart Account Kit)
- Fee sponsorship (OpenZeppelin Relayer, self-paid fallback)
