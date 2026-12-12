// Read an account's test USDC balance (and whether it has a USDC trustline) via Stellar RPC.
// Read-only: nothing is signed or sent.
import {
  Account,
  Address,
  Asset,
  BASE_FEE,
  Contract,
  Keypair,
  rpc,
  scValToNative,
  TimeoutInfinite,
  TransactionBuilder,
  xdr,
} from "lifafa";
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

/**
 * USDC balance of ANY address, including a passkey wallet (C...), read from the USDC token
 * contract itself (its `balance` function, as a free dry run). Contract wallets need no
 * trustline: the token contract keeps their balance directly.
 */
export async function getUsdcBalance(address: string): Promise<bigint> {
  // Dry runs need a source account but never use it; this is the all-zero public key.
  const anyone = new Account("GAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAWHF", "0");
  const tx = new TransactionBuilder(anyone, { fee: BASE_FEE, networkPassphrase: config.networkPassphrase })
    .addOperation(new Contract(config.usdc.contractId).call("balance", Address.fromString(address).toScVal()))
    .setTimeout(TimeoutInfinite)
    .build();
  const sim = await new rpc.Server(config.rpcUrl).simulateTransaction(tx);
  if (!rpc.Api.isSimulationSuccess(sim) || !sim.result) throw new Error("could not read USDC balance");
  return BigInt(scValToNative(sim.result.retval));
}
