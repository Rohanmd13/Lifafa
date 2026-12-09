# Lifafa web app (Deliverable 2)

Static web app for Lifafa. **Stellar testnet only.** No backend, no database, no keys stored.
Author: Rohan M D.

Stack: Vite + plain TypeScript. One `index.html` with simple path routing:

| Path | Page |
|---|---|
| `/` | Create page (sender locks USDC, gets a share link) |
| `/l/<id>` | Claim page for lifafa `<id>` |

When hosted, the static host needs one rule: send every path to `index.html`.

## Run it (Windows PowerShell)

```powershell
cd C:\dev\lifafa\web
npm install      # first time only
npm test         # unit tests
npm run dev      # open http://localhost:5173
npm run build    # production files in web\dist
```

## Plan

Part 1: create page (classic wallets only)
1. [x] Scaffold Vite + TS app, path router, tests
2. [ ] TypeScript bindings from the live contract (`stellar contract bindings typescript`)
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
