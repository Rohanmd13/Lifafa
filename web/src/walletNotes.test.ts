import { describe, expect, it } from "vitest";
import { walletNetworkNote } from "./walletNotes";

const TESTNET = "Test SDF Network ; September 2015";
const MAINNET = "Public Global Stellar Network ; September 2015";

describe("walletNetworkNote", () => {
  it("is quiet when the wallet says Testnet", () => {
    expect(walletNetworkNote("varial", TESTNET)).toBeUndefined();
  });
  it("warns when the wallet is on mainnet", () => {
    expect(walletNetworkNote("varial", MAINNET)).toMatch(/switch the network to Testnet/);
  });
  it("is quiet for xBull (cannot report network, but signs with the Testnet passphrase we pass)", () => {
    expect(walletNetworkNote("xbull", undefined)).toBeUndefined();
  });
  it("explains LOBSTR's limits", () => {
    expect(walletNetworkNote("lobstr", undefined)).toMatch(/LOBSTR/);
  });
});
