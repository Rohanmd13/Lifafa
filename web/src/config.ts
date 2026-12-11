// All network settings in one place. Everything here is PUBLIC (no secrets).
// TESTNET ONLY: Lifafa must never point at mainnet in this phase.
import { networks } from "lifafa";

export const config = {
  network: "TESTNET",
  networkPassphrase: networks.testnet.networkPassphrase, // "Test SDF Network ; September 2015"
  rpcUrl: "https://soroban-testnet.stellar.org",
  explorerUrl: "https://stellar.expert/explorer/testnet",
  // Stellar's free TESTNET faucet (gives play-money XLM). Does not exist on mainnet.
  friendbotUrl: "https://friendbot.stellar.org",
  lifafaContractId: networks.testnet.contractId, // CC36252...YCFV (embedded by the bindings)
  usdc: {
    // Circle testnet USDC (Stellar Asset Contract), fixed in the Lifafa constructor.
    contractId: "CBIELTK6YBZJU5UP2WWQEUCYKLPU6AUNZ2BQ4WWFEIE3USCIHMXQDAMA",
    code: "USDC",
    issuer: "GBBD47IF6LWK7P7MDEVSCWR7DPUWV3NY3DTQEVFL4NAT4AQH3ZLLFLA5",
    decimals: 7,
  },
} as const;
