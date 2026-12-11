import { describe, expect, it } from "vitest";
import { config } from "./config";

// Safety net: the app must stay on testnet.
describe("config", () => {
  it("is testnet only", () => {
    expect(config.networkPassphrase).toBe("Test SDF Network ; September 2015");
    expect(config.rpcUrl).toContain("testnet");
    expect(config.explorerUrl).toContain("/testnet");
    expect(config.friendbotUrl).toBe("https://friendbot.stellar.org");
  });

  it("points at the deployed Lifafa contract", () => {
    expect(config.lifafaContractId).toBe("CC36252ASJETXEMRK5KDPCIVRG7T3FGIVHSNBNMC7J77HFMWFJTHYCFV");
  });
});
