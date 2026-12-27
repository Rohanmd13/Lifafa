# Lifafa — Testnet Evidence

Everything here is on **Stellar Testnet** only. No mainnet, no real funds.
Builder: Rohan M D.

## Deliverable 1 — Soroban contract

### Contract

| Item | Value | Link |
|---|---|---|
| Lifafa contract | `CC36252ASJETXEMRK5KDPCIVRG7T3FGIVHSNBNMC7J77HFMWFJTHYCFV` | [stellar.expert](https://stellar.expert/explorer/testnet/contract/CC36252ASJETXEMRK5KDPCIVRG7T3FGIVHSNBNMC7J77HFMWFJTHYCFV) |
| WASM hash | `01a2b57abb036940b6fec9880be44e05a9430b42fe47a40ad755994c047151c4` | — |
| Token (constructor arg): Circle testnet USDC contract | `CBIELTK6YBZJU5UP2WWQEUCYKLPU6AUNZ2BQ4WWFEIE3USCIHMXQDAMA` | [stellar.expert](https://stellar.expert/explorer/testnet/contract/CBIELTK6YBZJU5UP2WWQEUCYKLPU6AUNZ2BQ4WWFEIE3USCIHMXQDAMA) |
| USDC asset (Circle testnet issuer) | `USDC:GBBD47IF6LWK7P7MDEVSCWR7DPUWV3NY3DTQEVFL4NAT4AQH3ZLLFLA5` | [stellar.expert](https://stellar.expert/explorer/testnet/asset/USDC-GBBD47IF6LWK7P7MDEVSCWR7DPUWV3NY3DTQEVFL4NAT4AQH3ZLLFLA5) |

Calling `token()` on the deployed contract returns the USDC contract id above.

### Test accounts

| Role | Address | Link |
|---|---|---|
| lifafa-dev (deployer / sender) | `GAENIMFW3KERCYQY7LTGRXY6JX7THS6NUNEZ7DFBVMPMZMRTVSEMYIX2` | [stellar.expert](https://stellar.expert/explorer/testnet/account/GAENIMFW3KERCYQY7LTGRXY6JX7THS6NUNEZ7DFBVMPMZMRTVSEMYIX2) |
| claimer-1 | `GASKQZJVX5LT46A74MDWWI4N5PL2B6HOHJI4DDNQ4GKF6WQHLN2ELWJE` | [stellar.expert](https://stellar.expert/explorer/testnet/account/GASKQZJVX5LT46A74MDWWI4N5PL2B6HOHJI4DDNQ4GKF6WQHLN2ELWJE) |
| claimer-2 | `GCFOQOEZKJRZDNZB2O536V4QDWCAKOZT7APP2IGO3Y7UT6GWVF3Q7NZ6` | [stellar.expert](https://stellar.expert/explorer/testnet/account/GCFOQOEZKJRZDNZB2O536V4QDWCAKOZT7APP2IGO3Y7UT6GWVF3Q7NZ6) |

### Transactions

| Step | Tx hash | Link |
|---|---|---|
| Upload contract WASM | `5b9ed33ed931e2e4a9e861c6497da0260552d8e53f7b46f1e1c667696939037e` | [stellar.expert](https://stellar.expert/explorer/testnet/tx/5b9ed33ed931e2e4a9e861c6497da0260552d8e53f7b46f1e1c667696939037e) |
| Deploy contract (constructor sets USDC) | `56fa2e2942b7046654207fff16005f5aff4c26aba35627d84f1c0ed3913ba851` | [stellar.expert](https://stellar.expert/explorer/testnet/tx/56fa2e2942b7046654207fff16005f5aff4c26aba35627d84f1c0ed3913ba851) |
| USDC trustline: lifafa-dev | `e04ac99d7bc463db42f97ca790961292eff0aa4f7d17bd9211eec690fd40fef8` | [stellar.expert](https://stellar.expert/explorer/testnet/tx/e04ac99d7bc463db42f97ca790961292eff0aa4f7d17bd9211eec690fd40fef8) |
| USDC trustline: claimer-1 | `e7e09318aa858ddc9910e38b4edf73aee246dfbc84168f80adb2e5be25706745` | [stellar.expert](https://stellar.expert/explorer/testnet/tx/e7e09318aa858ddc9910e38b4edf73aee246dfbc84168f80adb2e5be25706745) |
| USDC trustline: claimer-2 | `0d16ed4281b80599d1546749da367b3924390129efc80f61b085deb1719e335d` | [stellar.expert](https://stellar.expert/explorer/testnet/tx/0d16ed4281b80599d1546749da367b3924390129efc80f61b085deb1719e335d) |

### End-to-end run on testnet (lifafa id `0`)

Settings: 3 shares × 1 USDC (`10000000` units, 7 decimals) = 3 USDC locked, expiry 300 seconds
(`expires_at` = `1796385542`, 2026-12-04T11:59:02Z).

| Step | Result | Tx hash | Link |
|---|---|---|---|
| `create` by lifafa-dev | lifafa `0` created, 3 USDC moved into the contract, `Created` event | `6bccfb768bb3a1c8864a09faac9d4ebff7b05d7faefc094401cbb4676dbeabc4` | [stellar.expert](https://stellar.expert/explorer/testnet/tx/6bccfb768bb3a1c8864a09faac9d4ebff7b05d7faefc094401cbb4676dbeabc4) |
| `claim` by claimer-1 | 1 USDC paid to claimer-1, `Claimed` event (claimed_count 1) | `54fa00c223037791ca196a48d64c41c630cd02688acf5fcfc87d207522c03dc2` | [stellar.expert](https://stellar.expert/explorer/testnet/tx/54fa00c223037791ca196a48d64c41c630cd02688acf5fcfc87d207522c03dc2) |
| `claim` by claimer-2 | 1 USDC paid to claimer-2, `Claimed` event (claimed_count 2) | `b2ed19d45adedbacebb8ac6e102ea2258e5d0b220949799f03800c6b38414546` | [stellar.expert](https://stellar.expert/explorer/testnet/tx/b2ed19d45adedbacebb8ac6e102ea2258e5d0b220949799f03800c6b38414546) |
| `claim` by claimer-1 **again** | **Rejected**: `HostError: Error(Contract, #8)` = `AlreadyClaimed`. Rejected in simulation, so no transaction was submitted and no money moved. | — (not submitted) | — |

Balances after the claims (USDC units): lifafa-dev `170000000`, claimer-1 `10000000`,
claimer-2 `10000000`, contract `10000000` (1 unclaimed share).

| Step | Result | Tx hash | Link |
|---|---|---|---|
| `refund` by lifafa-dev, after expiry (2026-12-04T11:59:25Z) | 1 USDC (1 unclaimed share) returned to the sender, `Refunded` event, `refunded: true` | `39ffd622234bfa53614011c28aea19d2da97cfa291ccc5397138f9addb49dd4d` | [stellar.expert](https://stellar.expert/explorer/testnet/tx/39ffd622234bfa53614011c28aea19d2da97cfa291ccc5397138f9addb49dd4d) |

Final balances (USDC units): lifafa-dev `180000000` (20 − 3 locked + 1 refunded = 18 USDC),
claimer-1 `10000000`, claimer-2 `10000000`, contract `0`.

Final `get_lifafa(0)`:
`{"amount_per_share":"10000000","claimed_count":2,"expires_at":1796385542,"refunded":true,"sender":"GAENIMFW3KERCYQY7LTGRXY6JX7THS6NUNEZ7DFBVMPMZMRTVSEMYIX2","share_count":3}`

**Refunds from the app ("Take back" button):** on 2026-12-25 the sender also took back the unclaimed money of
lifafas `4`, `5`, `6` and `10` in the live app: [`22ad40cc…`](https://stellar.expert/explorer/testnet/tx/22ad40ccf20dda6e07d975eae765431928bad9ef9346eb690975d67f3beb2c7d), [`891908c5…`](https://stellar.expert/explorer/testnet/tx/891908c56559dc5ab15b7192ae8cc0e0d15e5b28c3037788b52fd2c1a2364798), [`7d48e673…`](https://stellar.expert/explorer/testnet/tx/7d48e673937043d3c4d2d61b6f194d0296d707296bc6e96dac4f26f436934a1f), [`5a9930f9…`](https://stellar.expert/explorer/testnet/tx/5a9930f940473a6470094dbc843c88097c37f7fc0118f5ff91afd1d60adf1ec1).
Details are in "Deliverable 3 — Take back in the live app" below.

## Deliverable 2 — web app

### Public testnet app

**https://lifafa-orcin.vercel.app**: static site on Vercel (no backend, no database, no secrets),
deployed from `github.com/Rohanmd13/Lifafa` (branch `main`, Root Directory `web/`). Testnet only.

| Page | Link |
|---|---|
| Create page | [lifafa-orcin.vercel.app](https://lifafa-orcin.vercel.app/) |
| Claim page (example: lifafa `2`) | [lifafa-orcin.vercel.app/l/2](https://lifafa-orcin.vercel.app/l/2) |

Checked on 2026-12-12 against the live site:
- `/`, `/l/2` and `/l/999999` all serve the app (the `/l/:id` rewrite in `web/vercel.json` works);
  an unknown path like `/hello` returns 404; `/favicon.svg` loads.
- WhatsApp/Telegram link preview tags present (`og:title` "Lifafa: you've got a lifafa! (testnet)").
- In a browser: `/` shows the create form; `/l/2` reads lifafa `2` live from testnet
  ("1 of 2 left"); no console errors or warnings.
- Live script `assets/index-5HEglJFT.js` is the same content-hashed file as a clean-clone build of
  commit `395dd43` made with the exact `vercel.json` commands.
- Every Vercel build runs `npm run check:testnet`; a test build with a mainnet RPC address failed.
- The live script contains the testnet passphrase, testnet RPC, Friendbot and the Lifafa contract id.
  It also contains the mainnet passphrase and `horizon.stellar.org`, but only as library constants
  (the Stellar SDK's and wallet kit's lists of networks, and an unused kit default); the app's own
  code selects testnet everywhere.


### Phone run on the live site (lifafa id `2`, second share): WhatsApp → xBull web wallet → claim

Opened **https://lifafa-orcin.vercel.app/l/2** from a WhatsApp message on a phone, connected with the
**xBull web wallet**, and claimed through the live app with a brand-new account. Verified on chain
(Stellar RPC `getTransaction`, testnet Horizon); the claim call was decoded as `claim` on the Lifafa
contract `CC36…YCFV` with lifafa id `2` and the claimer below.

| Role | Address | Link |
|---|---|---|
| Claimer (new account, xBull web wallet on phone) | `GDRQMUPHPHJRCKONI6EUNWV5GBEJ6MIEJFQISCWSAQBSGE5GAIGGVZMH` | [stellar.expert](https://stellar.expert/explorer/testnet/account/GDRQMUPHPHJRCKONI6EUNWV5GBEJ6MIEJFQISCWSAQBSGE5GAIGGVZMH) |

| # | Step (in the live app, on the phone) | Result | Tx hash | Link |
|---|---|---|---|---|
| 1 | **Get test XLM** (Friendbot) | `create_account`, 10000 test XLM. 2026-12-11T19:54:06Z | `99d784f20c347edc350f67b3936941f8ce4b0cde5f1f945dd885aeb1810b9ed7` | [stellar.expert](https://stellar.expert/explorer/testnet/tx/99d784f20c347edc350f67b3936941f8ce4b0cde5f1f945dd885aeb1810b9ed7) |
| 2 | **Add USDC to my wallet** (signed in xBull) | `change_trust` USDC:GBBD…FLA5. 2026-12-11T19:54:26Z | `1965e9e34621cae5b12774fb49fbbc41552de97bca78080e51ef3fdec8171c5a` | [stellar.expert](https://stellar.expert/explorer/testnet/tx/1965e9e34621cae5b12774fb49fbbc41552de97bca78080e51ef3fdec8171c5a) |
| 3 | **Claim 1 USDC** (signed in xBull) | 1 USDC paid, SUCCESS, ledger `6199047`, 2026-12-11T19:54:46Z | `d7c27ab299f85f29f1346a2bd18fcb7e20f1175f879f905cff87e8cb8a3bbcc0` | [stellar.expert](https://stellar.expert/explorer/testnet/tx/d7c27ab299f85f29f1346a2bd18fcb7e20f1175f879f905cff87e8cb8a3bbcc0) |

(Horizon also lists the claim as operation
[`26624704131407873`](https://horizon-testnet.stellar.org/operations/26624704131407873), its id for the
same transaction `d7c27ab2…bcc0`.)

After the run: claimer's USDC balance `10000000` (1 USDC); lifafa `2` is now fully claimed:
`{"amount_per_share":"10000000","claimed_count":2,"expires_at":1797101306,"refunded":false,"sender":"GCPPJ6J57KWFXHEIT6D6AHFTWSEEW72EZ7P4V2QINAGTCC2KVKBFSMNE","share_count":2}`

Screenshots of this phone run are kept by Rohan in his `screenshots` folder (not in this repo). The phone was
either the Samsung Galaxy S24 FE or the iPhone 16; which one was not recorded. Classic-wallet claims on both
phones will be redone in the final evidence run.

### Passkey ("Claim with fingerprint") wallet made on a phone (Android Chrome, live site)

Made on **https://lifafa-orcin.vercel.app** in Android Chrome with **Claim with fingerprint**
(passkey via Google Password Manager + fingerprint). Checked on the phone: the cancel message showed,
the wallet was created, and a reload kept it. No claim yet (that is step 4).

The wallet is an OpenZeppelin smart account (Smart Account Kit, account WASM
`c514d35e…04b9e1`, stellar-accounts v0.8.0) owned by the phone's passkey. The deploy fee was paid by the
**temporary in-browser Friendbot fee payer** (a throwaway testnet account made in the phone's browser;
to be replaced by the OpenZeppelin Relayer). Verified on chain: Stellar RPC `getLedgerEntries` (the
wallet's instance runs the WASM above) and `getTransaction` (the transaction's `createContractV2`
derives exactly this address).

| Item | Value | Link |
|---|---|---|
| Passkey wallet (C-address) | `CDO5D3KS4RMVXV6SPPPMWG75DJEHC23STJFRROGJYDLGOYCZWF3NQR77` | [stellar.expert](https://stellar.expert/explorer/testnet/contract/CDO5D3KS4RMVXV6SPPPMWG75DJEHC23STJFRROGJYDLGOYCZWF3NQR77) |
| Wallet deploy tx (SUCCESS, ledger `6217654`, 2026-12-12T21:45:22Z) | `1fb424e36e133a3e25282d09e65242df61872ca08e5b12633cf880706f4f3d5b` | [stellar.expert](https://stellar.expert/explorer/testnet/tx/1fb424e36e133a3e25282d09e65242df61872ca08e5b12633cf880706f4f3d5b) |
| Fee payer (temporary, throwaway) | `GARDJ3R6KI5G3HDUJDLHPAS3XPUF7K6CAFJYUK4VHK5KQNLL6QOQF3HE` | [stellar.expert](https://stellar.expert/explorer/testnet/account/GARDJ3R6KI5G3HDUJDLHPAS3XPUF7K6CAFJYUK4VHK5KQNLL6QOQF3HE) |

### First claim with a passkey wallet (lifafa id `4`): Chrome virtual authenticator, real testnet

Automated run of `web/src/passkeyBrowser.testnet.test.ts` (opt-in) in real Google Chrome, with Chrome's
WebAuthn **virtual authenticator** standing in for a fingerprint. On the real claim page `/l/4` it made
a passkey wallet, tapped **Claim my share** (the authenticator signed the wallet's approval), and the
**temporary fee payer** paid the fee. A second claim from the same wallet was refused with
"already claimed" before any signing. Verified on chain (Stellar RPC `getTransaction`, `stellar contract
invoke --send=no`): the transaction's only operation is Lifafa `claim(4, CCW2…5JGE)`, its only
authorization entry is the C-wallet's, it returned `10000000`, and the wallet's USDC balance is
`10000000` (1 USDC). No trustline step: a C-address wallet's USDC is held by the USDC token contract.

Lifafa `4` was created for these tests with the local testnet identity `lifafa-dev`
(5 shares × 1 USDC, 24 h, `expires_at` `1797198927`).

| Item | Value | Link |
|---|---|---|
| `create` lifafa 4 (sender `GAEN…MYIX2`) | `c102a94373070fe3e226a9672a6568540d5abdc2a60f516f8e7a5dbbb55d99d4` | [stellar.expert](https://stellar.expert/explorer/testnet/tx/c102a94373070fe3e226a9672a6568540d5abdc2a60f516f8e7a5dbbb55d99d4) |
| Passkey wallet (virtual authenticator) | `CCW2RLZ57XHUO5OWPOQOIAW5CMSOFLS34RH7XBSZBGDKIAMH4ODY5JGE` | [stellar.expert](https://stellar.expert/explorer/testnet/contract/CCW2RLZ57XHUO5OWPOQOIAW5CMSOFLS34RH7XBSZBGDKIAMH4ODY5JGE) |
| `claim` tx (SUCCESS, ledger `6217791`, 2026-12-12T21:56:47Z), 1 USDC | `f650b761d9cd1591db9ef5d1524eb5382206b98e2a77f0cbdd56b907eedacbd4` | [stellar.expert](https://stellar.expert/explorer/testnet/tx/f650b761d9cd1591db9ef5d1524eb5382206b98e2a77f0cbdd56b907eedacbd4) |
| Fee payer (temporary, throwaway) | `GBBUPIWOO2PFJRYKJ2SY65VRXRCNVRQG2GN3KWLD3FPPINV3TPMK55RL` | [stellar.expert](https://stellar.expert/explorer/testnet/account/GBBUPIWOO2PFJRYKJ2SY65VRXRCNVRQG2GN3KWLD3FPPINV3TPMK55RL) |

After the run: `get_lifafa(4)` =
`{"amount_per_share":"10000000","claimed_count":1,"expires_at":1797198927,"refunded":false,"sender":"GAENIMFW3KERCYQY7LTGRXY6JX7THS6NUNEZ7DFBVMPMZMRTVSEMYIX2","share_count":5}`

### Passkey claims by Rohan on the live site (lifafa id `4`): laptop (virtual authenticator) + Android phone

Both on **https://lifafa-orcin.vercel.app/l/4**: tap 1 **Claim with fingerprint** (wallet), tap 2
**Claim my share** (passkey signs, temporary fee payer pays). Reported by Rohan and verified on chain
(Stellar RPC `getTransaction`/`getEvents`, `stellar contract invoke --send=no`): each transaction's only
operation is Lifafa `claim(4, <wallet>)`, its only authorization entry is that wallet's, it returned
`10000000`, and each wallet's USDC balance is `10000000` (1 USDC). Neither wallet ever had a trustline step.

| Run | Wallet (C-address) | Wallet deploy tx | Claim tx (all SUCCESS, 1 USDC) |
|---|---|---|---|
| Laptop, Chrome DevTools **virtual authenticator** | [`CAIKVF6TBSLCD6SJPHC4VNWYTFUDRYV6C2KYPZLIG4MRPGV2HGOUNHR4`](https://stellar.expert/explorer/testnet/contract/CAIKVF6TBSLCD6SJPHC4VNWYTFUDRYV6C2KYPZLIG4MRPGV2HGOUNHR4) | [`7a22d6af…6e9329`](https://stellar.expert/explorer/testnet/tx/7a22d6af09c61b1e98b5d8e826ca290d27107331197df0cc89f88c0b736e9329) (ledger `6217979`, 2026-12-12T22:12:27Z) | [`1bb2e8abf2476d2eaaec970bcd7e7acb3793470492b72003c1dd6c134e331d9d`](https://stellar.expert/explorer/testnet/tx/1bb2e8abf2476d2eaaec970bcd7e7acb3793470492b72003c1dd6c134e331d9d) (ledger `6217982`, 2026-12-12T22:12:42Z) |
| **Android phone, Chrome, real fingerprint** (wallet made in step 3, see above) | [`CDO5D3KS4RMVXV6SPPPMWG75DJEHC23STJFRROGJYDLGOYCZWF3NQR77`](https://stellar.expert/explorer/testnet/contract/CDO5D3KS4RMVXV6SPPPMWG75DJEHC23STJFRROGJYDLGOYCZWF3NQR77) | [`1fb424e3…4f3d5b`](https://stellar.expert/explorer/testnet/tx/1fb424e36e133a3e25282d09e65242df61872ca08e5b12633cf880706f4f3d5b) | [`2a79db923bc3a119e1c5611125358843d8cd8530f6f8b3fd1603221aebecb8ef`](https://stellar.expert/explorer/testnet/tx/2a79db923bc3a119e1c5611125358843d8cd8530f6f8b3fd1603221aebecb8ef) (ledger `6218008`, 2026-12-12T22:14:52Z) |

Fee payers (temporary, throwaway, one per browser tab): laptop `GDOHL4KKCXC3HRF7NM5YPBGFI6DLAACQNJ3TH7H6BD42XK2TMYNHEZV4`,
phone `GBXFB4ITPD5L3HMIJ2D5OALR3SXSKWZYUJLCVDCUW6DUJNQXURM2ZQUT`.

**Repeat claim refused (laptop wallet):** after a reload, **Claim my share** showed "This wallet already
claimed its share of this lifafa. Nothing was sent." and the button was disabled; nothing was signed or
sent. Re-checked on chain: a dry run of `claim(4, CAIKV…UNHR4)` returns `Error(Contract, #8)` = `AlreadyClaimed`.
Android phone: the claim worked and stellar.expert shows the transaction (screenshots kept by Rohan).

Also on lifafa `4`: **Rohan's run of the opt-in automated browser test**
(`web/src/passkeyBrowser.testnet.test.ts`, real Chrome + virtual authenticator, `LIFAFA_ID=4`), at about
03:32 IST (22:02 UTC); confirmed by Rohan. It made a new passkey wallet, claimed 15 s later, and its repeat
claim was refused as "already claimed":
wallet [`CCHZFECPZZZKRHWD66LGT7ZSADVI6OI2D65EG5KGO3FOCTXH3ZX6DRKQ`](https://stellar.expert/explorer/testnet/contract/CCHZFECPZZZKRHWD66LGT7ZSADVI6OI2D65EG5KGO3FOCTXH3ZX6DRKQ)
(deploy [`8bfcf79b…563719`](https://stellar.expert/explorer/testnet/tx/8bfcf79bc379570cc2bfe0f88ce46eb0d4372f6117b34e3c175393820f563719)),
claim [`b43f645331489f6192b13722d28822347df996222f8fca10cec0b67c8aaa7430`](https://stellar.expert/explorer/testnet/tx/b43f645331489f6192b13722d28822347df996222f8fca10cec0b67c8aaa7430)
(SUCCESS, ledger `6217862`, 1 USDC).

`get_lifafa(4)` after these runs: 4 of 5 shares claimed:
`{"amount_per_share":"10000000","claimed_count":4,"expires_at":1797198927,"refunded":false,"sender":"GAENIMFW3KERCYQY7LTGRXY6JX7THS6NUNEZ7DFBVMPMZMRTVSEMYIX2","share_count":5}`

### Step 6: iPhone Face ID + Telegram in-app browser (lifafa id `5`)

Lifafa `5` was created for these checks with the local testnet identity `lifafa-dev`
(3 shares × 1 USDC, 24 h, `expires_at` `1797364093` = 2026-12-15T19:48:13Z). Claim link:
https://lifafa-orcin.vercel.app/l/5

| Item | Value | Link |
|---|---|---|
| `create` lifafa 5 (sender `GAEN…MYIX2`), 3 USDC locked | `5adf4bd4e338453315700d34f2d64e62483772e3844c5ae105c2f9882cce2843` | [stellar.expert](https://stellar.expert/explorer/testnet/tx/5adf4bd4e338453315700d34f2d64e62483772e3844c5ae105c2f9882cce2843) |

`get_lifafa(5)` right after create:
`{"amount_per_share":"10000000","claimed_count":0,"expires_at":1797364093,"refunded":false,"sender":"GAENIMFW3KERCYQY7LTGRXY6JX7THS6NUNEZ7DFBVMPMZMRTVSEMYIX2","share_count":3}`

#### Step 6 – phone checks (reported by Rohan, 2026-12-15; claims verified on chain)

| # | Phone / how the link was opened | What happened | Result |
|---|---|---|---|
| 0 | Android Chrome, after clearing site data (step 5 re-check) | A **new** wallet was created and used; the old wallet `CDO5D…NQR77` was **not** reopened | **Fail** (open item, see below) |
| 1 | iPhone Safari, Face ID | New passkey wallet made with Face ID, share claimed (🎉); after a reload the wallet reconnected and showed "already claimed" | Pass |
| 2 | Android, Telegram in-app browser | Page loaded, fingerprint prompt appeared, share claimed (🎉) | Pass |
| 3 | iPhone, Telegram in-app browser | Page loaded (1 of 3 left), but Face ID never appeared; both buttons showed "The fingerprint step was cancelled… try again", and retrying didn't help | **Fail** → fixed in the app (below) |
| 4 | Android, WhatsApp link | Opened in the default browser; fingerprint worked | Pass |
| 5 | iPhone, WhatsApp link | Opened in a browser; Face ID worked | Pass |
| 6 | iPhone, Telegram → ⋯ → Open in Safari | Worked | Pass |
| 7 | Android repeat claim | Rohan: "no" (not shown as "already claimed"; a new wallet had been made in check 0) | Open item |

Claims on lifafa `5` (Stellar RPC `getEvents`, both 1 USDC, SUCCESS). Which phone made which wallet is
still to be matched by Rohan:

| Claimer wallet (C-address) | Claim tx | Time (UTC) |
|---|---|---|
| [`CDP5IRUYQCZW35CQAZECHK4GKETM3AJFEZQMXFA2BR525TXKXH4WQ4YV`](https://stellar.expert/explorer/testnet/contract/CDP5IRUYQCZW35CQAZECHK4GKETM3AJFEZQMXFA2BR525TXKXH4WQ4YV) | [`98e07c72a4a3229b582981d81ab362a9e5771d5dc530089578c566c262c2f22c`](https://stellar.expert/explorer/testnet/tx/98e07c72a4a3229b582981d81ab362a9e5771d5dc530089578c566c262c2f22c) | 2026-12-14T19:56:38Z (ledger `6250909`) |
| [`CCFQNX2ZWHEZTVZ6UCT4XVRIB6KLFC3ZRSH3PP4HE236FEM7VA47WDXW`](https://stellar.expert/explorer/testnet/contract/CCFQNX2ZWHEZTVZ6UCT4XVRIB6KLFC3ZRSH3PP4HE236FEM7VA47WDXW) | [`3f185c5ca6e9e960922b1539bb68aba89cb130fca252e8d9e04c8e9af667d0c8`](https://stellar.expert/explorer/testnet/tx/3f185c5ca6e9e960922b1539bb68aba89cb130fca252e8d9e04c8e9af667d0c8) | 2026-12-14T20:00:03Z (ledger `6250950`) |

`get_lifafa(5)` after these checks: 2 of 3 shares claimed (`"claimed_count":2`).

**Telegram on iPhone:** inside Telegram's in-app browser, passkeys are blocked by iOS. The page opens
from the Telegram link and the claim works after one extra tap (Open in Safari). Classic wallets are not
affected by this (the block is in iOS's passkey prompt; a classic-wallet claim from Telegram was not run
in this check).

**App fix (web app only, no contract change):** `web/src/browserCheck.ts` reads the user agent. On an
iPhone, a browser with `AppleWebKit` but no `Safari/`, or one naming Telegram / WhatsApp / FBAN / FBAV /
Instagram, counts as an in-app browser; there the fingerprint buttons are replaced by "Telegram's browser
can't use Face ID or fingerprint. Tap ⋯ → Open in Safari…" with a **Copy link** button, and a
`NotAllowedError` there is shown as that note instead of "cancelled". On Android, when passkeys aren't
available, the same note adds **Open in Chrome** (an `intent://` link to the same page). Real Safari and
Chrome keep the normal "cancelled" message. Adding `?debug=1` to a claim link shows a line with the
detection result, `PublicKeyCredential`, platform authenticator, last passkey error and the user agent.
Re-check after deploying `f90687c` (Rohan, 2026-12-15): iPhone Telegram **still** showed "The fingerprint
step was cancelled… try again" and Face ID never appeared, so the user-agent check alone did not catch
Telegram's iPhone browser (Open in Safari still worked; every other browser worked). Second fix: on iPhone, a
`NotAllowedError` that comes back in under 1.5 s (too fast for a Face ID sheet to have appeared) is treated
as "this app's browser can't use Face ID" (note + Copy link + a small "Try Face ID anyway" link), with no
user agent needed. Any `NotAllowedError` on a phone now also says "No Face ID or fingerprint prompt
appeared? Open this page in Safari or Chrome." The `?debug=1` line now starts with the build commit and
shows how many ms the last passkey call took.
Re-checked on 2026-12-25 with an iPhone 16 (lifafa `11`): the "Open in Safari" note appeared in Telegram and the
claim worked in Safari. **Step 6 done.**

### Step 7A – fee sponsorship proof (OpenZeppelin Stellar Channels, testnet; lifafa id `6`)

Opt-in test `web/src/channels.testnet.test.ts`: real Chrome with Chrome's **virtual authenticator** makes a
passkey wallet and claims one share of lifafa `6`. Both calls go through **OpenZeppelin Stellar Channels
(testnet instance, `https://channels.openzeppelin.com/testnet/`)** with our small client
`web/src/channelsRelayer.ts` (`{"params":{"func","auth"}}`, `Authorization: Bearer <one project testnet key>`,
key only in git-ignored `web/.env.local` as `VITE_CHANNELS_API_KEY`). The temporary fee payer and Friendbot
are **not** used. The live app is unchanged (still the temporary fee payer until step 7B).

Lifafa `6` was created for this with the local testnet identity `lifafa-dev` (5 shares × 1 USDC, 24 h,
`expires_at` `1797367608` = 2026-12-15T20:46:48Z):

| Item | Value | Link |
|---|---|---|
| `create` lifafa 6 (sender `GAEN…MYIX2`), 5 USDC locked, ledger `6251511` | `3bd2f5664813087f619d63ef0129540092c99a1b95fb7c741635b1403bd378b6` | [stellar.expert](https://stellar.expert/explorer/testnet/tx/3bd2f5664813087f619d63ef0129540092c99a1b95fb7c741635b1403bd378b6) |

The test ran **twice** (Rohan's run, then mine at 20:57:25Z); both passed, so there are two wallets and two
claims. Read back from Stellar RPC `getTransaction` (fee from `feeCharged`; resource fee from the Soroban meta).
Every one is a **fee bump**: the inner transaction's source is a Channels channel account, and the fee is paid
by the Channels fund account **`GCNJB6V5YIODDSSCWXZ2VOKMRPRVZ2V723RRQS6STXE6NWTGVOJY35CN`**. That account is
not ours: on Horizon it fee-bumped 200 different transactions between 13:46Z and 20:57Z that day. It is not the
new wallet (a `C…` contract, which can't pay fees) and not a temporary fee payer (none was made in this test).

| Run | Step | Tx hash | Fee paid by | Inner tx source (channel account) | Fee charged (XLM) |
|---|---|---|---|---|---|
| 1 (20:56Z) | Wallet creation → [`CDKGZLZBJMCHH7QJSZ43GZOJOLUO3AGTB7DPQ4GDG53QHW2SEDHIXG46`](https://stellar.expert/explorer/testnet/contract/CDKGZLZBJMCHH7QJSZ43GZOJOLUO3AGTB7DPQ4GDG53QHW2SEDHIXG46), ledger `6251627` | [`749e1dbc16bfd9522b8df284e85123b6f6f90f596ccdb17fbb3abff26a88f963`](https://stellar.expert/explorer/testnet/tx/749e1dbc16bfd9522b8df284e85123b6f6f90f596ccdb17fbb3abff26a88f963) | `GCNJB6…35CN` (Channels) | `GBETHNE33ZRJ7BY7OSVMKPL5XGPPXXKULI3PKUPRGL2OLRRJP57JCREK` | **0.0317351** = inclusion 0.0000200 + resource 0.0317151 |
| 1 | `claim(6, CDKGZ…XG46)`, returned `10000000`, ledger `6251629` | [`8f4b3af519e21aa60bafe6d3b637303ef304b1066c413074a72a5d2d1a4e91b6`](https://stellar.expert/explorer/testnet/tx/8f4b3af519e21aa60bafe6d3b637303ef304b1066c413074a72a5d2d1a4e91b6) | `GCNJB6…35CN` (Channels) | `GCQ2ZYAS4526DYADC7HVOS6ESKVTU3CLF4LIJ54ZMYQ7MLJE4KITBQVC` | **0.0983272** = inclusion 0.0000200 + resource 0.0983072 |
| 2 (20:57Z) | Wallet creation → [`CA6O2AR6IVZJVZX5T67JHFU4VHX7HBNTUXZUYCMKU7DOH5A563C7CI5Y`](https://stellar.expert/explorer/testnet/contract/CA6O2AR6IVZJVZX5T67JHFU4VHX7HBNTUXZUYCMKU7DOH5A563C7CI5Y), ledger `6251640` | [`9302338180f2ce420ecbb732cf06b64daf0e50453a1a1774a8a2cd8c647614c6`](https://stellar.expert/explorer/testnet/tx/9302338180f2ce420ecbb732cf06b64daf0e50453a1a1774a8a2cd8c647614c6) | `GCNJB6…35CN` (Channels) | `GANT3ZEYIYFGTSU3U3AE3BOZQVGE4TAJA6WA2KRY22NREBBGPYM6SAFC` | **0.0317351** = inclusion 0.0000200 + resource 0.0317151 |
| 2 | `claim(6, CA6O2…CI5Y)`, returned `10000000`, ledger `6251642` | [`b9df14c4e2e6586d5198b97187d99aba561476b9f17afc84b1b511aaf9a25ed0`](https://stellar.expert/explorer/testnet/tx/b9df14c4e2e6586d5198b97187d99aba561476b9f17afc84b1b511aaf9a25ed0) | `GCNJB6…35CN` (Channels) | `GDHHTM5LKXFGBEY3RURM7FKGK4OQCFKNC3O7LKSTWLLCGMWOD2V7LKO5` | **0.0983265** = inclusion 0.0000200 + resource 0.0983065 |

What each transaction carried (from its envelope): the claim's only authorization entry is signed by the
claiming wallet (`C…`, i.e. the passkey); the wallet-creation call's only authorization entry is signed by
`GAAH4OT36RRCCAGKARGPN2HLHT2NOBVFHO4GUHA6CF7UKQ4MMV24WQ4N`.
**The wallet-creation call is signed by the kit's public built-in deployer key, which isn't a Lifafa secret:**
smart-account-kit derives it from the fixed public seed `"openzeppelin-smart-account-kit"`, so anyone can
compute it; it only fixes the new wallet's address. (Checked 2026-12-15: its testnet account does hold about
19,093 test XLM, put there by others; anyone could spend that, and in these transactions it paid nothing:
Channels paid every fee.)

After both runs: each new wallet holds `10000000` (1 USDC) and `get_lifafa(6)` =
`{"amount_per_share":"10000000","claimed_count":2,"expires_at":1797367608,"refunded":false,"sender":"GAENIMFW3KERCYQY7LTGRXY6JX7THS6NUNEZ7DFBVMPMZMRTVSEMYIX2","share_count":5}`.

Cost per lifafa (testnet fee prices; mainnet uses the same fee model, and network settings can differ): one
new passkey wallet ≈ **0.0317 XLM**, one claim ≈ **0.0983 XLM**; the inclusion fee was only 0.00002 XLM each
time, the rest is resource fee (for a claim, mostly the wallet contract checking the passkey signature: a
classic-wallet claim of the same lifafa costs only ~0.0064 XLM, see Step 7B). So a lifafa claimed by N
first-time passkey users costs about N × 0.13 XLM in sponsored fees, or N × 0.098 XLM if they already have a wallet.

### Step 7B – fee sponsorship in the live app (how it works, and testnet proof)

**How sponsorship works for each wallet type** (code: `web/src/feeSponsor.ts`, `web/src/channelsRelayer.ts`).
Sponsor = **OpenZeppelin Stellar Channels, testnet instance**, called straight from the browser with ONE
project testnet key (`VITE_CHANNELS_API_KEY`, set in Vercel; visible in the browser, acceptable for a free
testnet key only). Lifafa runs no server and holds no signing keys.

- **Passkey wallets (wallet creation and claim):** the browser sends only the contract call and the
  signed authorization (`{"params":{"func","auth"}}`). **Channels builds the transaction from its own
  channel account, and its fund account fee-bumps it and pays.** The passkey signs only the authorization
  for that exact call (contract, function, arguments, nonce, expiry), so Channels can't change it. Wallet
  creation's authorization is signed by the kit's public built-in deployer key (see Step 7A).
  **TESTNET-ONLY backup:** if Channels fails (or there is no key), the old temporary in-browser fee payer
  (Friendbot test XLM, `tempFeePayer.ts` / `tempRelayer.ts`) sends it instead. It cannot exist on mainnet.
- **Classic wallets (Freighter/Varial, xBull, LOBSTR) claim:** the user signs the whole transaction (their
  account is its source); **Channels fee-bumps that user-signed transaction and pays** (`{"params":{"xdr"}}`).
  Channels' rules, found on testnet (2026-12-15): the transaction may be valid for **at most 60 s** ahead
  (`TIMEBOUNDS_TOO_FAR` for 300 s and 120 s; 60 s accepted, probe tx
  [`8ff0cc4d…b747`](https://stellar.expert/explorer/testnet/tx/8ff0cc4dde3e4ca4f835875861345fac5a2dbebeba566ead30ea0b7d6ddeb747),
  a read-only `get_lifafa(6)` signed by `lifafa-dev`), and its fee must **equal the resource fee** (no
  inclusion fee: `FEE_MISMATCH` otherwise). So the sponsored claim is built with a 50 s window (network
  clock) and inclusion fee 0, and the wallet signs it as assembled.
  **SOW fallback (self-paid):** if there is no key, Channels is down, or it says no (`FEE_LIMIT_EXCEEDED`,
  `POOL_CAPACITY`, any error), or the approval took too long, that zero-inclusion transaction can't be sent
  normally. The page first says why ("Lifafa's fee sponsor couldn't send your claim: … Your wallet will ask
  you to approve once more; this time you pay the small network fee yourself"), then the wallet signs a
  normal claim, sent through Stellar RPC, and **the user pays their own fee**. Never two signatures without
  that message.
- After every claim the page shows "Network fee paid by Lifafa's sponsor." or "You paid the network fee
  (x XLM)." (or the TESTNET-only backup line), next to the transaction link. `?debug=1` shows
  `Sponsor: on/off` and who paid the last fee (with the Channels error code, if any). `?sponsor=off` in a
  claim link turns the sponsor off for that page (for testing the fallbacks).

**Fees measured on testnet** (XLM; inclusion + resource; same fee model on mainnet, network settings can differ):

| Transaction | Fee | Source |
|---|---|---|
| New passkey wallet (Channels) | ~**0.032** (0.0317351 = 0.0000200 + 0.0317151) | Step 7A |
| Passkey claim (Channels) | ~**0.098** (0.0983272 = 0.0000200 + 0.0983072) | Step 7A |
| Classic-wallet claim, sponsored (Channels) | **0.0064328** (0.0000200 + 0.0064128) | below |
| Classic-wallet claim, self-paid | **0.0064129** (0.0000100 + 0.0064029) | below |

(A passkey claim costs far more than a classic one because the network also checks the passkey's
signature inside the wallet contract.)

**Classic-wallet proof** (CLI testnet identities as the "wallet", through the app's real `claimLifafa()`;
opt-in test `web/src/classicSponsor.testnet.test.ts`). Lifafas `7`, `8`, `9` were made for this by
`lifafa-dev` (create txs [`64e2c650…156f`](https://stellar.expert/explorer/testnet/tx/64e2c65016882fa989946f5c4587002986f29687a08f1dfc2cb3f4571c74156f),
[`a0067c16…975e`](https://stellar.expert/explorer/testnet/tx/a0067c166f375bf1971e3805565834c62e49b82a829829a843fe007c69d4975e),
[`64c516f3…ed2a`](https://stellar.expert/explorer/testnet/tx/64c516f3b5a6455c7fd31554ef0ab81b1c44b1869077a9a6f4a218df4cc5ed2a)).

| Lifafa | Run | Claim tx | Fee paid by | Fee (XLM) |
|---|---|---|---|---|
| 9 | **Sponsored** (claimer-1 `GASKQ…LWJE`), one signature | [`461c6bfa3279bac94329a2be100d476fa0cd92327cf5409919f9dd801316572a`](https://stellar.expert/explorer/testnet/tx/461c6bfa3279bac94329a2be100d476fa0cd92327cf5409919f9dd801316572a) | **Channels fund account `GCNJB6…35CN`** (fee bump; inner source = claimer, inner fee 77175 = resource fee only) | 0.0064328 |
| 8 | **Channels refused** (wrong key on purpose → `HTTP 401`), explained 2nd signature (claimer-2 `GCFOQ…7NZ6`) | [`40f42c71204c0bf4f23a76e6ebe02a34e646039d5ce2db62311f52d4b36556b1`](https://stellar.expert/explorer/testnet/tx/40f42c71204c0bf4f23a76e6ebe02a34e646039d5ce2db62311f52d4b36556b1) | **the claimer** (no fee bump) | 0.0064129 |
| 8 | First "sponsored" try, before the fee fix: Channels said `FEE_MISMATCH`, fallback worked, claimer paid | [`aed8ba47cb2a0e43225baaa21c8de4611938acf70f2a25ce2d350afb27fb12d9`](https://stellar.expert/explorer/testnet/tx/aed8ba47cb2a0e43225baaa21c8de4611938acf70f2a25ce2d350afb27fb12d9) | the claimer | 0.0064129 |
| 7 | Earlier code (before the fee fix): `FEE_MISMATCH` → self-paid; and wrong key → self-paid | [`3dfb7fc8…3b23`](https://stellar.expert/explorer/testnet/tx/3dfb7fc8ce82367d3db244865674f2eb919b4da9296d624b3f766618c0b03b23), [`4bb96c73…5e07`](https://stellar.expert/explorer/testnet/tx/4bb96c7362b36d3cef3dbdc288f083f41922e19c9615163e279791fc45e05e07) | the claimers | 0.0064128, 0.0064127 |

All returned `10000000` (1 USDC). **Passkey wallet creation through the app's own code** (opt-in
`passkeyBrowser.testnet.test.ts`, Chrome virtual authenticator, no claim): wallet
[`CCYZQE3CBALPOVVZSVZNCOGVDLPMEQZM3G5OLK5HNH3FBXPYUCS24S7D`](https://stellar.expert/explorer/testnet/contract/CCYZQE3CBALPOVVZSVZNCOGVDLPMEQZM3G5OLK5HNH3FBXPYUCS24S7D),
tx [`4c5bdb7f0eebcedc3638158bec9f2ae8d58d48f128e060e9673e42b9e6cb6797`](https://stellar.expert/explorer/testnet/tx/4c5bdb7f0eebcedc3638158bec9f2ae8d58d48f128e060e9673e42b9e6cb6797),
fee bump paid by Channels `GCNJB6…35CN` (0.0320070 XLM); no Friendbot used.

Checks on the deployed app: a sponsored classic claim, a self-paid classic claim (`?sponsor=off`), and a
sponsored passkey claim on a phone from a WhatsApp link with a brand-new wallet. **All three done on lifafa `11`**
(2026-12-25, see Deliverable 3, "Phone and laptop run").
Lifafa `6` closed (2026-12-15T20:46:48Z) before these were run: 3 of 5 shares unclaimed (taken back on 2026-12-25).
So lifafa `10` was made for them by `lifafa-dev` (5 shares × 1 USDC, 24 h, `expires_at` `1797721055` =
2026-12-19T22:57:35Z = 20 Dec 04:27 IST). Claim link: https://lifafa-orcin.vercel.app/l/10
Lifafa `10` also closed before the checks were run: **0 of 5 shares claimed**; the 5 USDC were
taken back on 2026-12-25. The three checks moved to lifafa `11`.

| Item | Value | Link |
|---|---|---|
| `create` lifafa 10 (sender `GAEN…MYIX2`), 5 USDC locked | `30d0a0e98f547cc9c88bf7c8c0cf665342e4b776cd0dbafab4c594f973ef6145` | [stellar.expert](https://stellar.expert/explorer/testnet/tx/30d0a0e98f547cc9c88bf7c8c0cf665342e4b776cd0dbafab4c594f973ef6145) |

### Create page with a festival cover + share link (lifafa id `11`), 2026-12-25

Created by Rohan on **https://lifafa-orcin.vercel.app** (build `8f42278`) with `lifafa-dev`: 6 shares × 1 USDC,
"48 hours", **Diwali** cover. Made for the phone run (claims below / in Deliverable 3).

**Share link: https://lifafa-orcin.vercel.app/l/11?cover=diwali** (the cover is only in the link; it is not
stored in the contract).

| Item | Value | Link |
|---|---|---|
| `create` lifafa 11, 6 USDC locked, SUCCESS, ledger `6441020`, 2026-12-25T19:59:19Z | `2ae38ef0793949ca2720acf29d215e1a314cbcecbed29424faa7b4ec12669bd2` | [stellar.expert](https://stellar.expert/explorer/testnet/tx/2ae38ef0793949ca2720acf29d215e1a314cbcecbed29424faa7b4ec12669bd2) |
| Sender (`lifafa-dev`) | `GAENIMFW3KERCYQY7LTGRXY6JX7THS6NUNEZ7DFBVMPMZMRTVSEMYIX2` | [stellar.expert](https://stellar.expert/explorer/testnet/account/GAENIMFW3KERCYQY7LTGRXY6JX7THS6NUNEZ7DFBVMPMZMRTVSEMYIX2) |

Verified on chain (Stellar RPC `getTransaction`): the only operation is `create(<sender>, 10000000, 6, 172800)` on the
Lifafa contract `CC36…YCFV`, and it returned id `11`. `expires_at` `1798401559` = 2026-12-27T19:59:19Z =
28 Dec 2026 01:29:19 IST (exactly 48 h after the create). `get_lifafa(11)` right after create:
`{"amount_per_share":"10000000","claimed_count":0,"expires_at":1798401559,"refunded":false,"sender":"GAENIMFW3KERCYQY7LTGRXY6JX7THS6NUNEZ7DFBVMPMZMRTVSEMYIX2","share_count":6}`

### First-time passkey claims with sponsored fees, on phones (lifafa id `11`), 2026-12-25

Two phone claims by Rohan on the live site from the lifafa `11` link: one opened from **WhatsApp** by a first-time
user, one on an **iPhone opened from Telegram**. On chain, both wallets were **brand new**: each was created
seconds before its claim and has made no other call. All four transactions are fee bumps **paid by OpenZeppelin
Channels' fund account `GCNJB6V5YIODDSSCWXZ2VOKMRPRVZ2V723RRQS6STXE6NWTGVOJY35CN`**, and each claim's only
authorization is signed by the claiming passkey wallet. Each wallet holds 1 USDC, with no trustline step.

| Passkey wallet | Step | Tx hash | Time (UTC), ledger | Fee paid by Channels (XLM) |
|---|---|---|---|---|
| A [`CBLJGAUOBRS4GIHTFAMG6AEVNDF34S2P2D2VQEYXYRVK6GBNEYGIMNC6`](https://stellar.expert/explorer/testnet/contract/CBLJGAUOBRS4GIHTFAMG6AEVNDF34S2P2D2VQEYXYRVK6GBNEYGIMNC6) | Wallet created | [`83900954819f024e720b72b345e5f2f967d66889905bfc4946bb0c5b586add19`](https://stellar.expert/explorer/testnet/tx/83900954819f024e720b72b345e5f2f967d66889905bfc4946bb0c5b586add19) | 20:03:44Z, `6441073` | 0.0112627 |
| A | **Claim, 1 USDC** | [`4cf633fa29db4d2ee84c156f0c3c063639fbc663c56b25ee5bc889c87d5eb68b`](https://stellar.expert/explorer/testnet/tx/4cf633fa29db4d2ee84c156f0c3c063639fbc663c56b25ee5bc889c87d5eb68b) | 20:04:04Z, `6441077` | 0.0322635 |
| B [`CAZNPE5A42RC5UDKXGETTNLRZE24K32NOIROMRZ5FUR3COUJMTJTBSLM`](https://stellar.expert/explorer/testnet/contract/CAZNPE5A42RC5UDKXGETTNLRZE24K32NOIROMRZ5FUR3COUJMTJTBSLM) | Wallet created | [`8d0b0c0d38853985e48f4dcd38cb214d6bcd217771ab4fd7ac7338cf49384a47`](https://stellar.expert/explorer/testnet/tx/8d0b0c0d38853985e48f4dcd38cb214d6bcd217771ab4fd7ac7338cf49384a47) | 20:07:54Z, `6441123` | 0.0113046 |
| B | **Claim, 1 USDC** | [`d1d8d3e87d5aa887a79ed4867801a4eb678e0811ca2adb86a971ceb38a6c3b0a`](https://stellar.expert/explorer/testnet/tx/d1d8d3e87d5aa887a79ed4867801a4eb678e0811ca2adb86a971ceb38a6c3b0a) | 20:08:09Z, `6441126` | 0.0323915 |

Devices (reported by Rohan):
- **Wallet A = the first-time WhatsApp claim** (01:34 IST): Samsung Galaxy S24 FE, link opened from WhatsApp,
  "I'm new: make a wallet", fingerprint. Step-by-step screenshots: to be added.
- **Wallet B** (01:38 IST): iPhone 16, link opened from Telegram. Face ID was blocked inside Telegram, the app's
  "Open in Safari" note appeared, and the share was claimed with Face ID in Safari. This is the iPhone Telegram
  re-check that step 6 was waiting for: **step 6 done**.

### Wallet setup buttons on the claim page: "Get test XLM" and "Add USDC to my wallet" (step 10)

A brand-new account (claimer C, [`GBSL3UKITYTK3W3K46C4XYG5G3XULQTCPGP4PHVLIXYHRKWWTC526N4Y`](https://stellar.expert/explorer/testnet/account/GBSL3UKITYTK3W3K46C4XYG5G3XULQTCPGP4PHVLIXYHRKWWTC526N4Y)) opened lifafa `11` with no testnet account and no USDC trustline, used the
two in-app buttons, then claimed. The account's whole history is these three transactions, 45 seconds end to end:

| # | In the app | On chain | Tx hash | Time (UTC) |
|---|---|---|---|---|
| 1 | **Get test XLM** | `create_account` by Friendbot, 10000 test XLM | [`f6410ca9924671c8ccd7095dcc60eba3896f087377b377c0a093a2112e71d94b`](https://stellar.expert/explorer/testnet/tx/f6410ca9924671c8ccd7095dcc60eba3896f087377b377c0a093a2112e71d94b) | 20:15:09Z |
| 2 | **Add USDC to my wallet** | `change_trust` USDC:GBBD…FLA5, signed by the account | [`29445acb1499b4a695083fe3fca9117f8e3b4d79e2abb6cc3f453a3d667696f0`](https://stellar.expert/explorer/testnet/tx/29445acb1499b4a695083fe3fca9117f8e3b4d79e2abb6cc3f453a3d667696f0) | 20:15:29Z |
| 3 | **Claim 1 USDC** | `claim(11, GBSL3…6N4Y)`, fee paid by Channels | [`a1c3d59835babf4b0e1ab2fe1c03443ab2b9a79a34542163ee9f38902a8beaf5`](https://stellar.expert/explorer/testnet/tx/a1c3d59835babf4b0e1ab2fe1c03443ab2b9a79a34542163ee9f38902a8beaf5) | 20:15:54Z |

The same buttons were added to the create page in `6a162d7` (checked that the right button shows; not yet
pressed there in a real run).

### First create from the web app (lifafa id `1`)

Created on the create page (`web/`, http://localhost:5173/) with **Varial (formerly Freighter)** on testnet,
signed in the wallet and submitted through Stellar RPC. Verified on chain with `getTransaction` and
`get_lifafa(1)`.

Settings: 3 shares × 1 USDC (`10000000` units) = 3 USDC locked, expiry "5 minutes (testing)" (300 s).

| Item | Value | Link |
|---|---|---|
| Sender (Varial wallet) | `GCPPJ6J57KWFXHEIT6D6AHFTWSEEW72EZ7P4V2QINAGTCC2KVKBFSMNE` | [stellar.expert](https://stellar.expert/explorer/testnet/account/GCPPJ6J57KWFXHEIT6D6AHFTWSEEW72EZ7P4V2QINAGTCC2KVKBFSMNE) |
| `create` tx (status SUCCESS, ledger `6167294`, 2026-12-09T23:48:40Z) | `bb8f6155dd48d874ef1f9757caa48ed25941d4a32a1c365f86f811f22839d715` | [stellar.expert](https://stellar.expert/explorer/testnet/tx/bb8f6155dd48d874ef1f9757caa48ed25941d4a32a1c365f86f811f22839d715) |
| Lifafa contract | `CC36252ASJETXEMRK5KDPCIVRG7T3FGIVHSNBNMC7J77HFMWFJTHYCFV` | [stellar.expert](https://stellar.expert/explorer/testnet/contract/CC36252ASJETXEMRK5KDPCIVRG7T3FGIVHSNBNMC7J77HFMWFJTHYCFV) |

`get_lifafa(1)` right after create:
`{"amount_per_share":"10000000","claimed_count":0,"expires_at":1796860420,"refunded":false,"sender":"GCPPJ6J57KWFXHEIT6D6AHFTWSEEW72EZ7P4V2QINAGTCC2KVKBFSMNE","share_count":3}`
(`expires_at` 1796860420 = 2026-12-09T23:53:40Z, exactly 300 s after the create.)

### First claim from the web app (lifafa id `2`): new wallet, Friendbot → trustline → claim

Run on the claim page (`/l/2`) with two **Varial** accounts on testnet: the sender, and a brand-new
empty account as the claimer. Every hash below was verified on chain (Stellar RPC `getTransaction`
and testnet Horizon); the two refusals were re-checked with `stellar contract invoke --send=no`.

Lifafa `2`: 2 shares × 1 USDC (`10000000` units) = 2 USDC locked, expiry 24 hours
(`expires_at` = `1797101306`, 2026-12-12T18:48:26Z).

| Role | Address | Link |
|---|---|---|
| Sender (Varial) | `GCPPJ6J57KWFXHEIT6D6AHFTWSEEW72EZ7P4V2QINAGTCC2KVKBFSMNE` | [stellar.expert](https://stellar.expert/explorer/testnet/account/GCPPJ6J57KWFXHEIT6D6AHFTWSEEW72EZ7P4V2QINAGTCC2KVKBFSMNE) |
| Claimer (new, empty Varial account) | `GCLCAUSJZGNQ53UNP7DPVXINPMJXY3RCD6QPNLFW53VYFJOHLT53ELNS` | [stellar.expert](https://stellar.expert/explorer/testnet/account/GCLCAUSJZGNQ53UNP7DPVXINPMJXY3RCD6QPNLFW53VYFJOHLT53ELNS) |

| # | Step (in the app) | Result | Tx hash | Link |
|---|---|---|---|---|
| 1 | `create` by sender (create page) | lifafa `2` created, 2 USDC locked. Ledger time 2026-12-11T18:48:26Z | `4b9b9e9a821c00f143f70d4b6a65c6a77e2cd2a185edc2abfbf8b3b60feb4a5b` | [stellar.expert](https://stellar.expert/explorer/testnet/tx/4b9b9e9a821c00f143f70d4b6a65c6a77e2cd2a185edc2abfbf8b3b60feb4a5b) |
| 2 | Claimer connects: page says "not on Testnet yet" → **Get test XLM** (Friendbot) | `create_account`, 10000 test XLM from Friendbot. 2026-12-11T18:56:56Z | `7d925f2f7875c1dd7fbbe77c48ded71b0d73f93491bf8c99fd0a9617332d398b` | [stellar.expert](https://stellar.expert/explorer/testnet/tx/7d925f2f7875c1dd7fbbe77c48ded71b0d73f93491bf8c99fd0a9617332d398b) |
| 3 | Page says "no USDC trustline" → **Add USDC to my wallet** (signed in Varial) | `change_trust` USDC:GBBD…FLA5, SUCCESS, ledger `6198362`, 2026-12-11T18:57:41Z | `1574bb774882fdc25dc056a4212ed43e5b0f928f423b6c05216330527bed95f0` | [stellar.expert](https://stellar.expert/explorer/testnet/tx/1574bb774882fdc25dc056a4212ed43e5b0f928f423b6c05216330527bed95f0) |
| 4 | Page says "You can claim 1 USDC" → **Claim 1 USDC** (signed in Varial) | 1 USDC paid to the claimer, SUCCESS, ledger `6198416`, 2026-12-11T19:02:11Z | `d89c10bb757de4dfa6a241a2beb56992163977afa243a51185542b8e8c00db9f` | [stellar.expert](https://stellar.expert/explorer/testnet/tx/d89c10bb757de4dfa6a241a2beb56992163977afa243a51185542b8e8c00db9f) |
| 5 | Claimer reloads and tries again | **Refused**: page says "You already claimed your share of this lifafa." Dry run: `HostError: Error(Contract, #8)` = `AlreadyClaimed`. Rejected in simulation, so nothing was submitted and no money moved. | — (not submitted) | — |
| 6 | Sender opens the link | **Refused**: page says "You sent this lifafa, so you can't claim from it." Dry run: `Error(Contract, #9)` = `SenderCannotClaim`. Nothing submitted. | — (not submitted) | — |

(stellar.expert also shows the claim as operation `26621994007105537` of tx `26621994007105536`;
those are its internal ids for the same transaction `d89c10bb…db9f`.)

After the run: claimer's USDC balance `10000000` (1 USDC); `get_lifafa(2)`:
`{"amount_per_share":"10000000","claimed_count":1,"expires_at":1797101306,"refunded":false,"sender":"GCPPJ6J57KWFXHEIT6D6AHFTWSEEW72EZ7P4V2QINAGTCC2KVKBFSMNE","share_count":2}`

### Wallet check: can LOBSTR sign on testnet? (checked 2026-12-10)

Rule (web/README.md): if LOBSTR cannot sign on testnet, do **not** work around it; record it here and
keep LOBSTR in the wallet list.

What was checked:

| Source | Finding |
|---|---|
| Stellar Wallets Kit 2.8.0, `modules/lobstr` source | `signTransaction` **ignores the network passphrase** (logs "Lobstr doesn't allow specifying the network that should be used"). `getNetwork()` is not supported. |
| `@lobstrco/signer-extension-api` 2.0.0 (used by the kit): README, CHANGELOG, type definitions | No mention of testnet, mainnet or a network passphrase anywhere. |
| LOBSTR signer-extension-api README on GitHub (v3.0.0, latest) | Its new `network` option picks a **blockchain** (Stellar, XRP Ledger, Solana), not testnet vs mainnet. No testnet mention. |
| LOBSTR help-centre articles on the signer extension | Signing is approved in the LOBSTR mobile app; no testnet mention. |

Result so far: **LOBSTR has no documented way to sign for Stellar testnet.** The app cannot ask it for
testnet, and the extension does not report its network. Freighter/Varial (reports its network) and xBull
(signs with the testnet passphrase we pass) both support testnet.

What the app does: LOBSTR stays in the wallet list. After connecting with LOBSTR the page shows:
"LOBSTR does not say which network it signs for, and its docs do not mention Testnet. Signing may fail
here. If it does, use Freighter or xBull." No workaround.

Still to confirm: a real LOBSTR signing attempt (phone app + extension) once the create form exists
(step 4). Result will be added here.

## Deliverable 3 — end-to-end testnet runs

### Take back in the live app (refund of lifafas `4`, `5`, `6`, `10`), 2026-12-25

Done by Rohan on **https://lifafa-orcin.vercel.app** (build `4b377cb`) with the sender's wallet `lifafa-dev`
(`GAENIMFW3KERCYQY7LTGRXY6JX7THS6NUNEZ7DFBVMPMZMRTVSEMYIX2`) connected in **Freighter** on testnet: open the
closed lifafa's link, tap **Take back N USDC**, approve in the wallet. Screenshots of the result pages are kept
by Rohan (not in this repo).

Verified on chain (Stellar RPC `getTransaction`): each transaction is SUCCESS, its only operation is `refund(<id>)`
on the Lifafa contract `CC36…YCFV`, its source account is the sender, and its return value is the amount below.
The sender paid the network fee (the SOW sponsors wallet creation and claims only).

| Lifafa | Claimed before closing | Taken back | Refund tx | Time (UTC), ledger | Fee (XLM) |
|---|---|---|---|---|---|
| 4 | 4 of 5 | 1 USDC | [`22ad40ccf20dda6e07d975eae765431928bad9ef9346eb690975d67f3beb2c7d`](https://stellar.expert/explorer/testnet/tx/22ad40ccf20dda6e07d975eae765431928bad9ef9346eb690975d67f3beb2c7d) | 2026-12-25T19:49:59Z, `6440908` | 0.0065190 |
| 5 | 2 of 3 | 1 USDC | [`891908c56559dc5ab15b7192ae8cc0e0d15e5b28c3037788b52fd2c1a2364798`](https://stellar.expert/explorer/testnet/tx/891908c56559dc5ab15b7192ae8cc0e0d15e5b28c3037788b52fd2c1a2364798) | 2026-12-25T19:52:04Z, `6440933` | 0.0042546 |
| 6 | 2 of 5 | 3 USDC | [`7d48e673937043d3c4d2d61b6f194d0296d707296bc6e96dac4f26f436934a1f`](https://stellar.expert/explorer/testnet/tx/7d48e673937043d3c4d2d61b6f194d0296d707296bc6e96dac4f26f436934a1f) | 2026-12-25T19:52:34Z, `6440939` | 0.0042546 |
| 10 | 0 of 5 | 5 USDC | [`5a9930f940473a6470094dbc843c88097c37f7fc0118f5ff91afd1d60adf1ec1`](https://stellar.expert/explorer/testnet/tx/5a9930f940473a6470094dbc843c88097c37f7fc0118f5ff91afd1d60adf1ec1) | 2026-12-25T19:53:44Z, `6440953` | 0.0008516 |

Total taken back: 10 USDC. `lifafa-dev`'s balance went from 2 to **12 USDC**, and `get_lifafa` now shows
`"refunded":true` for all four.

### Phone and laptop run in the live app (lifafa id `11`), 2026-12-25

create → share → claim on the live site, all by Rohan. Lifafa `11`: 6 × 1 USDC, 48 h, Diwali cover, create tx
[`2ae38ef0…9bd2`](https://stellar.expert/explorer/testnet/tx/2ae38ef0793949ca2720acf29d215e1a314cbcecbed29424faa7b4ec12669bd2). All 5 claims below were read from the
contract's `Claimed` events (Stellar RPC `getEvents`), and each transaction was decoded: SUCCESS, one operation,
`claim(11, <claimer>)`, returned `10000000` (1 USDC).

| # | Claimer | Wallet type, device | Claim tx | Time (UTC) | Fee paid by | Fee (XLM) |
|---|---|---|---|---|---|---|
| 1 | [`CBLJGAUOBRS4GIHTFAMG6AEVNDF34S2P2D2VQEYXYRVK6GBNEYGIMNC6`](https://stellar.expert/explorer/testnet/contract/CBLJGAUOBRS4GIHTFAMG6AEVNDF34S2P2D2VQEYXYRVK6GBNEYGIMNC6) | Passkey (new), Samsung Galaxy S24 FE, from WhatsApp, fingerprint | [`4cf633fa29db4d2ee84c156f0c3c063639fbc663c56b25ee5bc889c87d5eb68b`](https://stellar.expert/explorer/testnet/tx/4cf633fa29db4d2ee84c156f0c3c063639fbc663c56b25ee5bc889c87d5eb68b) | 20:04:04Z | Sponsor: Channels `GCNJB6…35CN` (fee bump) | 0.0322635 |
| 2 | [`CAZNPE5A42RC5UDKXGETTNLRZE24K32NOIROMRZ5FUR3COUJMTJTBSLM`](https://stellar.expert/explorer/testnet/contract/CAZNPE5A42RC5UDKXGETTNLRZE24K32NOIROMRZ5FUR3COUJMTJTBSLM) | Passkey (new), iPhone 16, from Telegram → opened in Safari, Face ID | [`d1d8d3e87d5aa887a79ed4867801a4eb678e0811ca2adb86a971ceb38a6c3b0a`](https://stellar.expert/explorer/testnet/tx/d1d8d3e87d5aa887a79ed4867801a4eb678e0811ca2adb86a971ceb38a6c3b0a) | 20:08:09Z | Sponsor: Channels `GCNJB6…35CN` (fee bump) | 0.0323915 |
| 3 | [`GCPPJ6J57KWFXHEIT6D6AHFTWSEEW72EZ7P4V2QINAGTCC2KVKBFSMNE`](https://stellar.expert/explorer/testnet/account/GCPPJ6J57KWFXHEIT6D6AHFTWSEEW72EZ7P4V2QINAGTCC2KVKBFSMNE) | Classic, Freighter on a laptop | [`068a419cc9a4ef3a636f308b0f21ee447cdd7440a7e4a8a9d72312dd19fcc98f`](https://stellar.expert/explorer/testnet/tx/068a419cc9a4ef3a636f308b0f21ee447cdd7440a7e4a8a9d72312dd19fcc98f) | 20:11:34Z | Sponsor: Channels `GCNJB6…35CN` (fee bump) | 0.0030271 |
| 4 | [`GCLCAUSJZGNQ53UNP7DPVXINPMJXY3RCD6QPNLFW53VYFJOHLT53ELNS`](https://stellar.expert/explorer/testnet/account/GCLCAUSJZGNQ53UNP7DPVXINPMJXY3RCD6QPNLFW53VYFJOHLT53ELNS) | Classic, Freighter on a laptop, link with `sponsor=off` | [`af36db2bd029850fd5f576fa4a4cc265339edf74e9a18ee66e772d2da1a92d88`](https://stellar.expert/explorer/testnet/tx/af36db2bd029850fd5f576fa4a4cc265339edf74e9a18ee66e772d2da1a92d88) | 20:12:54Z | **The claimer itself** (no fee bump) | 0.0030169 |
| 5 | [`GBSL3UKITYTK3W3K46C4XYG5G3XULQTCPGP4PHVLIXYHRKWWTC526N4Y`](https://stellar.expert/explorer/testnet/account/GBSL3UKITYTK3W3K46C4XYG5G3XULQTCPGP4PHVLIXYHRKWWTC526N4Y) | Classic, brand-new account (setup buttons, see Deliverable 2) | [`a1c3d59835babf4b0e1ab2fe1c03443ab2b9a79a34542163ee9f38902a8beaf5`](https://stellar.expert/explorer/testnet/tx/a1c3d59835babf4b0e1ab2fe1c03443ab2b9a79a34542163ee9f38902a8beaf5) | 20:15:54Z | Sponsor: Channels `GCNJB6…35CN` (fee bump) | 0.0030265 |

After the run `get_lifafa(11)` shows `"claimed_count":5` of 6. The last share is left on purpose: after the lifafa
closes (2026-12-27T19:59:19Z = 28 Dec 01:29 IST) the sender takes it back in the app. Still to do.

### Create, claim and Take back from the app (lifafa id `12`), 2026-12-25

Done by Rohan in the app with two wallet-app wallets. The times are before the new version went live (`7e125b4`,
2026-12-26 about 04:00 UTC). Lifafa `12`: 2 shares × 0.5 USDC = 1 USDC locked, open for 5 minutes (closed 23:19:44Z). Found through the
contract's events and decoded with Stellar RPC `getTransaction`: each is SUCCESS with one operation on `CC36…YCFV`.

| # | Step | On chain | Tx hash | Time (UTC), ledger | Fee (XLM), paid by |
|---|---|---|---|---|---|
| 1 | Create | `create(GAENI…MYIX2, 5000000, 2, 300)`, returned id `12` | [`075613cc43e808ebb144a1c40bcbff926767e801db63e0edfbd625b17966e96f`](https://stellar.expert/explorer/testnet/tx/075613cc43e808ebb144a1c40bcbff926767e801db63e0edfbd625b17966e96f) | 23:14:44Z, `6443365` | 0.0043864, sender |
| 2 | Claim | `claim(12, GCPPJ…FSMNE)`, 0.5 USDC paid | [`29bac74ce7c59244746220b77ce46c4de332e564c2d2f896c47e2aa24a04cb55`](https://stellar.expert/explorer/testnet/tx/29bac74ce7c59244746220b77ce46c4de332e564c2d2f896c47e2aa24a04cb55) | 23:15:44Z, `6443377` | 0.0026083, claimer (no sponsor) |
| 3 | **Take back** | `refund(12)`, 0.5 USDC back to the sender | [`aff82fa5a6329c0d6929dda519f936d9f569a4ad7b2f05d4a53d1e21238ba3bc`](https://stellar.expert/explorer/testnet/tx/aff82fa5a6329c0d6929dda519f936d9f569a4ad7b2f05d4a53d1e21238ba3bc) | 23:50:34Z, `6443795` | 0.0008516, sender |

Sender: [`GAENIMFW3KERCYQY7LTGRXY6JX7THS6NUNEZ7DFBVMPMZMRTVSEMYIX2`](https://stellar.expert/explorer/testnet/account/GAENIMFW3KERCYQY7LTGRXY6JX7THS6NUNEZ7DFBVMPMZMRTVSEMYIX2) (`lifafa-dev`).
Claimer: [`GCPPJ6J57KWFXHEIT6D6AHFTWSEEW72EZ7P4V2QINAGTCC2KVKBFSMNE`](https://stellar.expert/explorer/testnet/account/GCPPJ6J57KWFXHEIT6D6AHFTWSEEW72EZ7P4V2QINAGTCC2KVKBFSMNE).
`get_lifafa(12)` now shows `"claimed_count":1` of 2 and `"refunded":true`.

### Phone claims on the new live version (lifafa id `13`), 2026-12-26

On **https://lifafa-orcin.vercel.app** (steps 1 and 2 on build `7e125b4`, steps 3 to 5 while `ef62eac` was live). Lifafa `13`: 5 shares × 1 USDC = 5 USDC locked, 48 hours
(closes 2026-12-28T04:04:30Z). Decoded the same way; all SUCCESS.

| # | Step | On chain | Tx hash | Time (UTC), ledger | Fee (XLM), paid by |
|---|---|---|---|---|---|
| 1 | Create | `create(GAENI…MYIX2, 10000000, 5, 172800)`, returned id `13` | [`b3abdcff01c506900834fd079bf04d09d6575196e5f0f0343056b102eb694f99`](https://stellar.expert/explorer/testnet/tx/b3abdcff01c506900834fd079bf04d09d6575196e5f0f0343056b102eb694f99) | 04:04:30Z, `6446842` | 0.0316741, sender |
| 2 | Claim | `claim(13, CBLJG…IMNC6)`, 1 USDC paid | [`e29e93d90adaaa2475b3f3bdce0026ce56f0cdcf74c2af361110eb6c5c12dafc`](https://stellar.expert/explorer/testnet/tx/e29e93d90adaaa2475b3f3bdce0026ce56f0cdcf74c2af361110eb6c5c12dafc) | 04:05:50Z, `6446858` | 0.0035478, sponsor: Channels `GCNJB6…35CN` (fee bump) |
| 3 | Wallet `CCA5T…L343I` created | One operation, which creates exactly this address (smart account WASM `c514d35e…04b9e1`) | [`7a71c190127204d81f901147725787c4dc98a145c0a1ac4badc60e980bc8c08d`](https://stellar.expert/explorer/testnet/tx/7a71c190127204d81f901147725787c4dc98a145c0a1ac4badc60e980bc8c08d) | 20:55:05Z, `6458969` | 0.0112627, sponsor: Channels `GCNJB6…35CN` (fee bump) |
| 4 | Claim | `claim(13, CCA5T…L343I)`, 1 USDC paid | [`6e6b8452c3fd18ed2c0bf2112f6aa6a88ee3ed74c158787edeb6076e145f8733`](https://stellar.expert/explorer/testnet/tx/6e6b8452c3fd18ed2c0bf2112f6aa6a88ee3ed74c158787edeb6076e145f8733) | 20:55:20Z, `6458972` | 0.0325761, sponsor: Channels `GCNJB6…35CN` (fee bump) |
| 5 | Claim | `claim(13, CAZNP…TBSLM)`, 1 USDC paid | [`16e2d9899a0d6eb6b5d94bf741fd646723b6d551d12037d88838a2371f905cfa`](https://stellar.expert/explorer/testnet/tx/16e2d9899a0d6eb6b5d94bf741fd646723b6d551d12037d88838a2371f905cfa) | 20:59:15Z, `6459019` | 0.0049688, sponsor: Channels `GCNJB6…35CN` (fee bump) |

Claimer in step 2: fingerprint wallet [`CBLJGAUOBRS4GIHTFAMG6AEVNDF34S2P2D2VQEYXYRVK6GBNEYGIMNC6`](https://stellar.expert/explorer/testnet/contract/CBLJGAUOBRS4GIHTFAMG6AEVNDF34S2P2D2VQEYXYRVK6GBNEYGIMNC6) on a
Samsung Galaxy S24 FE. This wallet **already existed** (made for lifafa `11`) and was opened again, so this is **not** a first-time claim.

Claimer in step 4: fingerprint wallet [`CCA5T4QQUGIBPFL5NIHNFUODSF25G56RHEJB5C5RXCUQ2GWL5XVL343I`](https://stellar.expert/explorer/testnet/contract/CCA5T4QQUGIBPFL5NIHNFUODSF25G56RHEJB5C5RXCUQ2GWL5XVL343I),
created 15 seconds before its claim. Phone, person and how the link was opened: **to be confirmed by Rohan**.

Claimer in step 5: [`CAZNPE5A42RC5UDKXGETTNLRZE24K32NOIROMRZ5FUR3COUJMTJTBSLM`](https://stellar.expert/explorer/testnet/contract/CAZNPE5A42RC5UDKXGETTNLRZE24K32NOIROMRZ5FUR3COUJMTJTBSLM), the
iPhone 16 wallet made for lifafa `11`. It **already existed**, so this is **not** a first-time claim.

In steps 4 and 5 the only authorization is the claiming wallet's own. After them `get_lifafa(13)` shows `"claimed_count":3` of 5.

### Take back of two old lifafas from the live dashboard (lifafas `3` and `1`), 2026-12-26

Done by Rohan at **https://lifafa-orcin.vercel.app/dashboard** (build `ef62eac`) with the sender's wallet
[`GCPPJ6J57KWFXHEIT6D6AHFTWSEEW72EZ7P4V2QINAGTCC2KVKBFSMNE`](https://stellar.expert/explorer/testnet/account/GCPPJ6J57KWFXHEIT6D6AHFTWSEEW72EZ7P4V2QINAGTCC2KVKBFSMNE). The network had
archived both records, so each transaction also restored its lifafa's record. Decoded with Stellar RPC `getTransaction`:
both are SUCCESS, with one operation on `CC36…YCFV`.

| Lifafa | Claimed before closing | On chain | Refund tx | Time (UTC), ledger | Fee (XLM), paid by |
|---|---|---|---|---|---|
| 3 | 0 of 3 | `refund(3)`, 3 USDC back to the sender | [`17960c0f7efe92c9bae7965fbb4aab079ebbc537957f76ad872c910f3818c264`](https://stellar.expert/explorer/testnet/tx/17960c0f7efe92c9bae7965fbb4aab079ebbc537957f76ad872c910f3818c264) | 04:31:10Z, `6447162` | 0.0042546, sender |
| 1 | 0 of 3 | `refund(1)`, 3 USDC back to the sender | [`25a584895f8d351b6a4aa4ad23d2169fdef660a734a5e66ee93599bb36576632`](https://stellar.expert/explorer/testnet/tx/25a584895f8d351b6a4aa4ad23d2169fdef660a734a5e66ee93599bb36576632) | 04:31:25Z, `6447165` | 0.0042546, sender |

Total taken back: 6 USDC. `get_lifafa` now shows `"refunded":true` for both.
