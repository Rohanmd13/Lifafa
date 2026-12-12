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
  // Passkey ("Claim with fingerprint") wallets via Smart Account Kit (npm `smart-account-kit`,
  // github.com/stellar/smart-account-kit). Values copied from the kit's official testnet list:
  // demo/.env.example and docs/deployments-stellar-accounts-0.8-2026-10-25.md, and checked on
  // testnet with `stellar contract info interface`. All public; no keys here.
  passkey: {
    // OpenZeppelin smart account (stellar-accounts v0.8.0). Uploaded once to testnet; each person's
    // wallet is its own copy of this code.
    accountWasmHash: "c514d35ea67eaea9bfc1fb3327854c0c06111bc1ddebd4fe217c504c1004b9e1",
    // Shared testnet contract that checks passkey (WebAuthn) signatures.
    webauthnVerifierAddress: "CC7EKIHQP3TN4CARQDND6CEOY2UXLWWC2X5GHTD5NLAT7BG5GPZIOM3F",
    // Name shown by the phone when it asks for a fingerprint / Face ID.
    rpName: "Lifafa",
    // The kit reads old transactions from Horizon; pin it to testnet.
    horizonUrl: "https://horizon-testnet.stellar.org",
    // OFF: the kit's default indexer (Mercury) would receive the passkey's credential ID.
    // Rule: no passkey data goes to any outside service.
    indexerUrl: false,
  },
} as const;
