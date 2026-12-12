// OPT-IN live test that WRITES to Stellar TESTNET: makes a real passkey wallet contract.
// Skipped unless LIFAFA_LIVE_WRITE=1. Run it in PowerShell with:
//   $env:LIFAFA_LIVE_WRITE = "1"; npx vitest run src/passkeyWallet.testnet.test.ts; Remove-Item Env:LIFAFA_LIVE_WRITE
//
// No real fingerprint here: a SOFTWARE passkey (a P-256 key made in memory for this run) stands in
// for the phone. Making the wallet only needs the passkey's PUBLIC key; the deploy is paid by the
// temporary Friendbot fee payer, exactly as in the app. Nothing is saved or printed except public addresses.
import { describe, expect, it } from "vitest";
import { MemoryStorage } from "smart-account-kit";
import { rpc, xdr } from "lifafa";
import { config } from "./config";
import { createPasskeyWallets, makePasskeyKit } from "./passkeyWallet";
import { getFeePayerAddress } from "./tempFeePayer";
import { walletAddressFor } from "./walletRecovery";

const env = (globalThis as { process?: { env?: Record<string, string | undefined> } }).process?.env;
const live = env?.LIFAFA_LIVE_WRITE === "1";

const b64url = (bytes: Uint8Array) =>
  btoa(String.fromCharCode(...bytes)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");

/** A software "authenticator": registration only (all that creating a wallet needs). */
function softwarePasskey() {
  return {
    async startRegistration() {
      const keys = await crypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, true, ["sign", "verify"]);
      const raw = new Uint8Array(await crypto.subtle.exportKey("raw", keys.publicKey)); // 65 bytes, 0x04...
      const id = b64url(crypto.getRandomValues(new Uint8Array(16)));
      return {
        id,
        rawId: id,
        type: "public-key" as const,
        clientExtensionResults: {},
        response: { clientDataJSON: "", attestationObject: "", publicKey: b64url(raw), publicKeyAlgorithm: -7, transports: ["internal" as const] },
      };
    },
    async startAuthentication(): Promise<never> {
      throw new Error("not needed in this test");
    },
  };
}

describe.skipIf(!live)("passkey wallet on testnet (writes)", () => {
  it("creates and deploys a wallet paid by the fee payer, then a fresh page restores it from storage", async () => {
    const storage = new MemoryStorage(); // stands in for this browser's localStorage
    const site = { rpId: "lifafa.test", allowedOrigins: ["https://lifafa.test"] };
    const kit = makePasskeyKit({ ...site, storage, webAuthn: softwarePasskey() as never });
    const wallets = createPasskeyWallets({ kit: () => kit, supported: () => true, prefund: getFeePayerAddress });

    const created = await wallets.create();
    if (!created.ok) throw new Error(`create failed: ${created.problem}`);
    const { contractId } = created.wallet;
    expect(contractId).toMatch(/^C[A-Z2-7]{55}$/);
    // Step 5's formula gives exactly the address the kit used (passkey ID → wallet address).
    expect(walletAddressFor(created.wallet.credentialId, kit.deployerPublicKey)).toBe(contractId);

    // The wallet contract really exists on testnet.
    const server = new rpc.Server(config.rpcUrl);
    const instance = await server.getContractData(contractId, xdr.ScVal.scvLedgerKeyContractInstance());
    expect(instance).toBeTruthy();

    // A new page in the same browser (same storage) opens it silently, without a prompt.
    const kit2 = makePasskeyKit({ ...site, storage, webAuthn: softwarePasskey() as never });
    const wallets2 = createPasskeyWallets({ kit: () => kit2, supported: () => true, prefund: getFeePayerAddress });
    expect(await wallets2.restore()).toEqual(created.wallet);

    // "Claim with fingerprint" again in that browser reuses the wallet, never a second one.
    expect(await wallets2.create()).toEqual({ ok: true, wallet: created.wallet });

    console.log(`passkey wallet ${config.explorerUrl}/contract/${contractId}`);
  }, 180_000);
});
