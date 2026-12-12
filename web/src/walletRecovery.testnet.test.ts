// Read-only testnet check (needs internet, writes nothing): the recovery lookup finds the real
// creation transaction of Rohan's phone passkey wallet from public chain data alone.
import { describe, expect, it } from "vitest";
import { findWalletBirth } from "./walletRecovery";

describe("wallet recovery lookup on testnet (read-only)", () => {
  it("finds the phone wallet's creation transaction (see EVIDENCE.md)", async () => {
    expect(await findWalletBirth("CDO5D3KS4RMVXV6SPPPMWG75DJEHC23STJFRROGJYDLGOYCZWF3NQR77")).toEqual({
      contractId: "CDO5D3KS4RMVXV6SPPPMWG75DJEHC23STJFRROGJYDLGOYCZWF3NQR77",
      creationTransactionHash: "1fb424e36e133a3e25282d09e65242df61872ca08e5b12633cf880706f4f3d5b",
      creationLedger: 6217654,
      birthWasmHash: "c514d35ea67eaea9bfc1fb3327854c0c06111bc1ddebd4fe217c504c1004b9e1",
    });
  }, 60_000);
});
