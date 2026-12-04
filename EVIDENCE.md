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
