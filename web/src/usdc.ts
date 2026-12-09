// Read an account's test USDC balance (and whether it has a USDC trustline) via Stellar RPC.
// Read-only: nothing is signed or sent.
import { Asset, Keypair, rpc, xdr } from "lifafa";
import { config } from "./config";

export type UsdcStatus =
  | { kind: "noAccount" } // address not created on testnet yet (never funded)
  | { kind: "noTrustline" } // account exists but cannot hold USDC yet
  | { kind: "ok"; balance: bigint }; // balance in units (7 decimals)

export function usdcAsset(): Asset {
  return new Asset(config.usdc.code, config.usdc.issuer);
}

/** Pure decision, easy to test: what we found on chain -> what to tell the user. */
export function usdcStatusFrom(accountExists: boolean, trustlineBalance: bigint | undefined): UsdcStatus {
  if (!accountExists) return { kind: "noAccount" };
  if (trustlineBalance === undefined) return { kind: "noTrustline" };
  return { kind: "ok", balance: trustlineBalance };
}

export async function getUsdcStatus(address: string): Promise<UsdcStatus> {
  const accountId = Keypair.fromPublicKey(address).xdrAccountId();
  const accountKey = xdr.LedgerKey.account(new xdr.LedgerKeyAccount({ accountId }));
  const trustlineKey = xdr.LedgerKey.trustline(
    new xdr.LedgerKeyTrustLine({ accountId, asset: usdcAsset().toTrustLineXDRObject() }),
  );

  const server = new rpc.Server(config.rpcUrl);
  const { entries } = await server.getLedgerEntries(accountKey, trustlineKey);

  let accountExists = false;
  let trustlineBalance: bigint | undefined;
  for (const entry of entries) {
    const type = entry.val.switch();
    if (type === xdr.LedgerEntryType.account()) accountExists = true;
    if (type === xdr.LedgerEntryType.trustline()) {
      trustlineBalance = BigInt(entry.val.trustLine().balance().toString());
    }
  }
  return usdcStatusFrom(accountExists, trustlineBalance);
}
