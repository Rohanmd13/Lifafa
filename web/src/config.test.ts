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

  it("passkey wallets use the kit's official testnet contracts and send nothing to an indexer", () => {
    expect(config.passkey.accountWasmHash).toBe(
      "c514d35ea67eaea9bfc1fb3327854c0c06111bc1ddebd4fe217c504c1004b9e1",
    );
    expect(config.passkey.webauthnVerifierAddress).toBe(
      "CC7EKIHQP3TN4CARQDND6CEOY2UXLWWC2X5GHTD5NLAT7BG5GPZIOM3F",
    );
    expect(config.passkey.horizonUrl).toBe("https://horizon-testnet.stellar.org");
    expect(config.passkey.indexerUrl).toBe(false);
  });

  it("points at the deployed Lifafa contract", () => {
    expect(config.lifafaContractId).toBe("CC36252ASJETXEMRK5KDPCIVRG7T3FGIVHSNBNMC7J77HFMWFJTHYCFV");
  });
});
