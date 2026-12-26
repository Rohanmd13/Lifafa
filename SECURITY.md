# Security

Lifafa is a **test version on Stellar testnet**. It has **not been audited**. Do not use it with real money.

## Lifafa never asks for your secret key

Not on the site, not in chat, not by email. You only approve in your own wallet app, or with your
fingerprint or face. Anyone who asks for a secret key or recovery phrase is trying to steal from you.

## What protects a lifafa

- **Contract:** no admin key, no upgrade function, no fee. Only the sender can create with their money
  (signature needed), each address can claim once (signature needed), and a refund only works after closing and
  only pays the original sender.
- **App:** testnet network, services and contract address are fixed in the code; a build fails if they are not
  testnet. Every contract call is dry-run before you sign. The app sends only the exact transaction it built.
- **Before locking money:** a summary shows the total, shares and closing time. Nothing is signed before that.
- **Slow network:** the app looks the same transaction up again; it doesn't send a second one.
- **Links:** the cover must be one of eight known names. The greeting is shown as plain text only, and is marked
  as coming from the link.
- **Browser:** only our own scripts may run, only the testnet services we use may be contacted, and other sites
  can't put Lifafa inside their page (`web/vercel.json`).
- **Data:** no server of ours, no database, no names or phone numbers. The browser keeps which wallet you use and, until a
  new lifafa is confirmed, its transaction hash, total and cover. For lifafas made on this device it also keeps the
  number, cover and transaction hash, so "My lifafas" can show them ("Clear history on this device" removes these).
  The greeting is never saved.
- **"My lifafas" (`/dashboard`):** read from the contract's public storage. Amounts and statuses are never taken from
  events or from this device. Anyone can read the same data for any wallet: that is how a public network works.

## Outside hosts

Everything the app contacts, and the rule in `web/vercel.json` (Content-Security-Policy) that allows it. Anything
else is blocked by the browser.

| Host | Used for | Allowed by |
|---|---|---|
| `soroban-testnet.stellar.org` | Stellar RPC: read, dry-run, send | `connect-src` |
| `horizon-testnet.stellar.org` | Finding a fingerprint wallet again from its passkey | `connect-src` |
| `friendbot.stellar.org` | Free test XLM | `connect-src` |
| `channels.openzeppelin.com` | Fee sponsor (testnet) | `connect-src` |
| `stellar.creit.tech` | Wallet icons in "Connect wallet" (pictures only) | `img-src` |
| Our own address, `/_vercel/insights/` | Vercel Web Analytics: visit counts | `script-src` and `connect-src` `'self'` |
| `wallet.xbull.app` | xBull web wallet, in its own window | Not needed: a separate window has its own rules |

Freighter/Varial and LOBSTR are browser extensions and contact no host from our page. Links to `stellar.expert`,
`xbull.app`, `varialwallet.com`, `lobstr.co` and `stellarwalletskit.dev` only open when tapped. Fonts come from our
own site: Google Fonts is not used. The libraries also contain addresses the app never calls (Mercury's indexer,
Stellar's Mainnet Horizon); these are blocked.

**Visit counts (Vercel Web Analytics).** No cookies, and nothing that names a person. Vercel sees the kind of page (home,
dashboard, claim page or other), the site you came from, and the general country, browser and device type. Its script would normally
send the full address; `web/src/analytics.ts` removes the lifafa number, cover, options and greeting first. Wallet
addresses and amounts are never sent. The script comes from our own address, so the security rules did not need loosening.

Passkeys: `Permissions-Policy` allows `publickey-credentials-get` and `publickey-credentials-create` for our own
address, which on the live site is `lifafa-orcin.vercel.app`.

## Known limits

- **Anyone with the link can claim.** "One share per wallet" is not "one share per person": one person can use
  several wallets. Share the link only with your group.
- **Anyone can change the cover or greeting in a link.** They can't change the money, the shares or the sender.
- **The fee sponsor's key (OpenZeppelin Channels, testnet) is visible in the browser.** It can only ask for testnet
  fees to be paid; it can't touch a lifafa or a wallet. This would have to change before any mainnet version.
- **xBull and LOBSTR can't tell the site which network they are on.** The app asks them to sign for testnet, and
  refuses a signature that is not for testnet.
- **A fingerprint wallet belongs to the site address** `lifafa-orcin.vercel.app` and to the passkey on your
  device or password manager. If the passkey is deleted, that wallet can't be opened.
- **"My lifafas" reads every lifafa in the contract** (up to 200 per request). That is fine for a small testnet
  contract. A busy one would need an indexer, because each visit would get slower.
- **Old lifafas are archived by the network, not lost.** About a week after a lifafa closes, its record is archived. Its last
  value can still be read, and can't change until someone restores it, so "My lifafas" and "Ready to take back" include
  it. Take back restores the record in the same transaction (a slightly higher network fee). If Stellar RPC ever
  returns no record, the app asks the contract directly, for up to 20 lifafas per visit. Only if something still
  can't be read does the page say "Older lifafas may not appear here".
- **Dependencies:** `npm audit` lists open findings inside the wallet libraries, with no compatible fix yet.
  `cargo audit` findings are in build and test tools, not in the deployed contract.

## Report a problem

Open a GitHub issue on this repository that says only "security question" and how to reach you. Don't put the
details or any secret key in the issue; you will get a private way to send them. Author: Rohan M D.
