import { describe, expect, it } from "vitest";
import { SmartAccountKit, type SmartAccountConfig } from "smart-account-kit";
import { config } from "./config";

// Step 1 check: our testnet values fit the Smart Account Kit's config type, and the kit starts with them.
describe("passkey kit config", () => {
  it("builds a Smart Account Kit on testnet from config", () => {
    const kitConfig: SmartAccountConfig = {
      rpcUrl: config.rpcUrl,
      networkPassphrase: config.networkPassphrase,
      ...config.passkey,
    };
    const kit = new SmartAccountKit(kitConfig);
    expect(kit).toBeTruthy();
  });
});
