# Lifafa web app (Deliverable 2)

Static web app for Lifafa. **Stellar testnet only.** No backend, no database, no keys stored.
Author: Rohan M D.

Stack: Vite + plain TypeScript. One `index.html` with simple path routing:

| Path | Page |
|---|---|
| `/` | Create page (sender locks USDC, gets a share link) |
| `/l/<id>` | Claim page for lifafa `<id>` |
| `/l/<id>/<cover>` | The same with a festival cover, e.g. `/l/11/diwali` (older `/l/11?cover=diwali` links still work) |

A greeting travels after `#` (`/l/11/diwali#g=Happy%20Diwali`). Browsers never send that part to a server.

When hosted, `vercel.json` sends each path to a ready-made HTML file (see "Link previews").

## Deploy (Vercel, testnet only)

Visits are counted with Vercel Web Analytics (`src/analytics.ts`): switch it on once in the Vercel dashboard
(project → **Analytics** → **Enable**). Until then the browser console shows one harmless "failed to load" line.

The app is a static site: Vercel only serves the built files. No backend, no database, no secrets,
no environment variables.

`vercel.json` (in this `web/` folder, which is the Vercel **Root Directory**) tells Vercel to:
1. `npm ci`: install exactly what `package-lock.json` lists.
2. `npm run bindings:build`: build `packages/lifafa` (its `dist/` is git-ignored, so it must be built).
3. `npm run check:testnet`: offline guard; **the deploy fails** if the app points anywhere but testnet
   or hard-codes a local address.
4. `npm run build`: type-check and build into `dist/`.
5. Rewrite lifafa links to `index.html` or `c/<cover>.html`, and add the security headers (see `SECURITY.md`).

**Fixed address: https://lifafa-orcin.vercel.app (production).** Passkey ("Claim with fingerprint")
wallets only work on the exact address where they were made, so test passkeys on this address only,
never on preview links, and do not rename the project or change this domain.

Share links are built from the address the site runs on (`shareLink()` in `src/router.ts`), so on
Vercel they use the live address automatically. Every push to `main` redeploys.

Try the same build as Vercel on your computer (PowerShell):

```powershell
cd C:\dev\lifafa\web
npm ci; npm run bindings:build; npm run check:testnet; npm run build; npm run preview
```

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

## Changing the pictures

The covers, hero and steps are 3D pictures. The originals are in `design/lifafa-v2/images`. After changing one, run
`npm run art` (makes the three sizes in `public/art`) and then `npm run brand` (link previews and the X banner).

## Changing the logo

The logo and icons are used only from `public/brand/`. To change them everywhere:

1. Replace the SVG files: `logo.svg` (horizontal), `logo-stacked.svg`, `logo-on-maroon.svg` (for dark backgrounds) and
   `favicon.svg` (icon). The lettering is Merienda ExtraBold (SIL Open Font License) turned into paths.
2. Run this (needs Google Chrome). It remakes the browser and app icons, the X profile picture and banner
   (`x-profile.png`, `x-banner.png`) and the eight link-preview pictures:

```powershell
cd C:\dev\lifafa\web
npm run brand
```

Colours live in CSS variables at the top of `src/style.css`.
Font: Plus Jakarta Sans (SIL Open Font License), served from our own site. Merienda is only in the logo, as paths.
The approved look is `design/lifafa-modern-design.html` (open it in a browser).

## Link previews (WhatsApp, Telegram)

Chat apps read `<meta>` tags and don't run JavaScript. So the build (`linkPreview.ts`) writes one HTML page per
cover, each with its own title and 1200 × 630 picture (`public/og/`). No server or edge function.
WhatsApp and Telegram remember a preview for a link they have seen, so test with a link that was never sent before.
The sender's greeting is not in the preview: chat apps never receive the part after `#`.

## Run it (Windows PowerShell)

```powershell
cd C:\dev\lifafa\web
npm run bindings:build   # first time only: build the contract bindings (web\packages\lifafa)
npm install               # first time only
npm test                  # unit tests + read-only testnet checks (needs internet)

# Optional: a live test that WRITES to testnet (throwaway account: Friendbot -> USDC trustline)
$env:LIFAFA_LIVE_WRITE = "1"; npx vitest run src/onboarding.testnet.test.ts; Remove-Item Env:LIFAFA_LIVE_WRITE
# Optional: live test of the TEMPORARY fee payer (Friendbot funds a throwaway account, which pays for one tx)
$env:LIFAFA_LIVE_WRITE = "1"; npx vitest run src/tempFeePayer.testnet.test.ts; Remove-Item Env:LIFAFA_LIVE_WRITE
# Optional: live test of a passkey wallet (software passkey; deploys a real wallet contract, paid by the fee payer)
$env:LIFAFA_LIVE_WRITE = "1"; npx vitest run src/passkeyWallet.testnet.test.ts; Remove-Item Env:LIFAFA_LIVE_WRITE
# Optional: real Chrome + virtual authenticator (needs Google Chrome): create, reconnect, and
# find the wallet again after ALL browser data is cleared
$env:LIFAFA_LIVE_WRITE = "1"; npx vitest run src/passkeyBrowser.testnet.test.ts; Remove-Item Env:LIFAFA_LIVE_WRITE
# Same plus a REAL claim (open lifafa with a share left; put its number instead of 4; uses one share)
$env:LIFAFA_LIVE_WRITE = "1"; $env:LIFAFA_ID = "4"; npx vitest run src/passkeyBrowser.testnet.test.ts; Remove-Item Env:LIFAFA_LIVE_WRITE, Env:LIFAFA_ID
# Optional: live test of the sending code (throwaway account; harmless read-only contract call)
$env:LIFAFA_LIVE_WRITE = "1"; npx vitest run src/sendTx.testnet.test.ts; Remove-Item Env:LIFAFA_LIVE_WRITE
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

Part 2: claim page at `/l/<id>` (classic wallets only)
1. [x] Show the lifafa without a wallet: amount each, shares left, countdown (network clock), end states
2. [x] Shared wallet card; checks: account on testnet, USDC trustline, sender can't claim, dry-run "already claimed"
3. [x] USDC trustline prompt ("Add USDC to my wallet") + "Get test XLM" Friendbot button (testnet only)
4. [x] Claim: sign, send via Stellar RPC, show amount + tx link
5. [x] Real run: empty second Varial account (Friendbot -> trustline -> claim) + sender-can't-claim check, in EVIDENCE.md

Later:
- [x] Sender's "Take back" button (calls `refund` after expiry; shown only to the sender's wallet)
- [x] Festival covers (`src/covers.ts`): original SVG art, chosen on the create page, carried in the link (`?cover=diwali`)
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

## Switching account or network in the wallet
- **Varial:** watched every 2 s with freighter-api's `WatchWalletChanges` (6.0.0, pinned to the kit's
  version). The address, balance and claim checks update by themselves, with no reload.
- **xBull (extension) and LOBSTR:** asked again when the tab gets focus, without any popup.
  The **xBull web wallet** can't be asked without opening its popup, so it is not checked on focus.
- **Before every signature** (create, trustline, claim) the page asks the wallet again; if the account
  or network changed it updates instead of signing. After signing it also verifies the signature is
  from the account shown, so a switched wallet can never send a transaction for the wrong account.
- **Switch wallet** button: disconnect + wallet picker in one tap.
