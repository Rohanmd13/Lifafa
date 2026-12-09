// Live read-only checks against Stellar TESTNET (needs internet).
import { describe, expect, it } from "vitest";
import { Keypair } from "lifafa";
import { config } from "./config";
import { getUsdcStatus } from "./usdc";

describe("getUsdcStatus on testnet", () => {
  it("claimer-1 (has a USDC trustline) shows a balance", async () => {
    const s = await getUsdcStatus("GASKQZJVX5LT46A74MDWWI4N5PL2B6HOHJI4DDNQ4GKF6WQHLN2ELWJE");
    expect(s.kind).toBe("ok");
  }, 30_000);

  it("the USDC issuer itself has no USDC trustline", async () => {
    // An issuer can never hold a trustline to its own asset: a real 'noTrustline' account.
    expect(await getUsdcStatus(config.usdc.issuer)).toEqual({ kind: "noTrustline" });
  }, 30_000);

  it("a brand-new random address does not exist on testnet", async () => {
    const fresh = Keypair.random().publicKey(); // public key only, never stored
    expect(await getUsdcStatus(fresh)).toEqual({ kind: "noAccount" });
  }, 30_000);
});
