// Getting a new wallet ready to receive a lifafa, on TESTNET only:
//   1. "Get test XLM": ask Stellar's testnet Friendbot to fund the account (free play money).
//   2. "Add USDC to my wallet": a one-time USDC trustline (changeTrust), signed in the wallet,
//      sent through Stellar RPC.
import { BASE_FEE, Networks, Operation, TransactionBuilder, rpc, type Account } from "lifafa";
import { config } from "./config";
import type { SignTransaction } from "./lifafa";
import { usdcAsset } from "./usdc";

function assertTestnet(): void {
  if (config.networkPassphrase !== Networks.TESTNET) {
    throw new Error("Lifafa is testnet-only: refusing to run outside Stellar Testnet.");
  }
}

// ---------- 1. Friendbot ----------

export type FriendbotOutcome = { ok: true; txHash?: string } | { ok: false; reason: string };

/** Pure: read Friendbot's reply. (It also tops up accounts that already exist.) */
export function friendbotOutcome(httpStatus: number, body: unknown): FriendbotOutcome {
  const b = (body ?? {}) as Record<string, unknown>;
  if (httpStatus === 200 && b.successful === true) {
    return { ok: true, txHash: typeof b.hash === "string" ? b.hash : undefined };
  }
  const text = JSON.stringify(body ?? "");
  if (/createAccountAlreadyExist|op_already_exists/.test(text)) return { ok: true }; // older Friendbot
  const extras = (b.extras ?? {}) as Record<string, unknown>;
  const reason = [b.detail, extras.reason].filter((x) => typeof x === "string" && x).join(" ");
  return { ok: false, reason: reason || `Friendbot answered ${httpStatus}` };
}

export async function fundWithFriendbot(address: string): Promise<FriendbotOutcome> {
  assertTestnet();
  const url = `${config.friendbotUrl}/?addr=${encodeURIComponent(address)}`;
  const response = await fetch(url);
  const body = await response.json().catch(() => undefined);
  return friendbotOutcome(response.status, body);
}

// ---------- 2. USDC trustline ----------

/** Pure (given the account): the one-operation changeTrust transaction for test USDC. */
export function buildTrustlineTx(account: Account) {
  assertTestnet();
  return new TransactionBuilder(account, {
    fee: (Number(BASE_FEE) * 10).toString(), // 0.00001 XLM; a little headroom if testnet is busy
    networkPassphrase: config.networkPassphrase,
  })
    .addOperation(Operation.changeTrust({ asset: usdcAsset() }))
    .setTimeout(180) // the wallet has 3 minutes to sign
    .build();
}

/** Build, ask the wallet to sign, send through Stellar RPC, wait for the result. Returns the tx hash. */
export async function addUsdcTrustline(
  address: string,
  signTransaction: SignTransaction,
  onSigned?: () => void,
): Promise<string> {
  const server = new rpc.Server(config.rpcUrl);
  const tx = buildTrustlineTx(await server.getAccount(address));

  const { signedTxXdr } = await signTransaction(tx.toXDR(), {
    networkPassphrase: config.networkPassphrase,
    address,
  });
  onSigned?.();

  const signed = TransactionBuilder.fromXDR(signedTxXdr, config.networkPassphrase);
  const sent = await server.sendTransaction(signed);
  if (sent.status !== "PENDING" && sent.status !== "DUPLICATE") {
    const code = sent.errorResult?.result().switch().name ?? sent.status;
    throw new Error(`The network did not accept the transaction (${code}).`);
  }

  const final = await server.pollTransaction(sent.hash, { attempts: 20 });
  if (final.status !== rpc.Api.GetTransactionStatus.SUCCESS) {
    throw new Error(`The transaction did not succeed (${final.status}).`);
  }
  return sent.hash;
}
