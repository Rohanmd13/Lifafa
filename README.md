# Lifafa

Send money to a whole WhatsApp or Telegram group as one link. The sender locks test USDC in a Stellar smart
contract, and the first people to open the link each claim one equal share.

**Status: testnet prototype, not audited. No real money.**

- Live app: https://lifafa-orcin.vercel.app
- Contract: [`CC36252ASJETXEMRK5KDPCIVRG7T3FGIVHSNBNMC7J77HFMWFJTHYCFV`](https://stellar.expert/explorer/testnet/contract/CC36252ASJETXEMRK5KDPCIVRG7T3FGIVHSNBNMC7J77HFMWFJTHYCFV) on Stellar Expert

## How it works

1. **Send.** Choose the amount per share, the number of shares and a cover. The money is locked in the contract.
2. **Share.** Post the link in your group. Each wallet can claim one share, with a fingerprint wallet or a wallet app.
3. **Take back.** After the lifafa closes, the sender can take back whatever nobody claimed.

The contract has no admin key and no fee, and can't be changed. Lifafa runs no server and never holds your keys.

## Run and test it on Windows

You need [Node.js](https://nodejs.org) 22.12 or newer. For the contract you also need [Rust](https://rustup.rs) 1.84 or newer.
In PowerShell:

```powershell
git clone https://github.com/Rohanmd13/Lifafa.git
cd Lifafa\web
npm ci
npm run bindings:build
npm run dev      # then open http://localhost:5173
```

Fingerprint wallets belong to the live address. To send or claim with one, use the live app.

```powershell
npm test         # app tests, from the web folder (some read Stellar testnet)
cd ..
cargo test       # contract tests, from the main folder
```

## More

- [EVIDENCE.md](EVIDENCE.md): testnet transactions, with links
- [SECURITY.md](SECURITY.md): what protects a lifafa, and the known limits
- [SOW-scope.md](SOW-scope.md): the approved scope
- [web/README.md](web/README.md): details of the web app

Built by Rohan M D with support from the Stellar India Instawards program.
