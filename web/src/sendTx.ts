// Send a signed transaction and find out for sure what happened to it.
//
// Every transaction Lifafa builds has an end time. So after sending there are only three endings:
//   confirmed, failed (nothing moved), or expired (its time ran out, so it can never go through).
// Until one of those is certain we keep checking the SAME transaction and never send a second one:
// that is what makes it safe to try again after a slow or broken connection.
import { rpc, TransactionBuilder, type Transaction, type xdr } from "lifafa";
import { config } from "./config";

export type TxState =
  | { kind: "confirmed"; returnValue?: xdr.ScVal; feeStroops?: bigint }
  | { kind: "failed" }
  | { kind: "expired" }
  | { kind: "waiting" }
  /** Too long ago: Stellar RPC no longer remembers that time. */
  | { kind: "unknown" };

export type TxServer = Pick<rpc.Server, "sendTransaction" | "getTransaction">;
const server = (): TxServer => new rpc.Server(config.rpcUrl);

/** The network said no, or the time ran out. Certain: nothing moved, so trying again is safe. */
export class TxDidNotHappenError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "TxDidNotHappenError";
  }
}

/** Sent, but we could not find out the ending. It may still go through: check `hash`, don't send again. */
export class TxNotConfirmedError extends Error {
  constructor(
    readonly hash: string,
    readonly validUntil: number,
  ) {
    super("The network has not confirmed the transaction yet.");
    this.name = "TxNotConfirmedError";
  }
}

/** Look one transaction up. `validUntil` = its end time (unix seconds, network clock). Throws if offline. */
export async function txState(hash: string, validUntil: number, s: Pick<TxServer, "getTransaction"> = server()): Promise<TxState> {
  const r = await s.getTransaction(hash);
  if (r.status === rpc.Api.GetTransactionStatus.SUCCESS) {
    return { kind: "confirmed", returnValue: r.returnValue, feeStroops: BigInt(r.resultXdr.feeCharged().toString()) };
  }
  if (r.status === rpc.Api.GetTransactionStatus.FAILED) return { kind: "failed" };
  if (Number(r.oldestLedgerCloseTime) > validUntil) return { kind: "unknown" };
  // A ledger that closed after the end time can't contain it, and neither can any later one.
  return Number(r.latestLedgerCloseTime) > validUntil ? { kind: "expired" } : { kind: "waiting" };
}

export type SendOptions = {
  server?: TxServer;
  /** Called with the hash just BEFORE sending, so it can be remembered if the page closes. */
  beforeSend?: (hash: string, validUntil: number) => void;
  sleep?: (ms: number) => Promise<void>;
  /** Give up waiting (TxNotConfirmedError) after this long. */
  maxWaitMs?: number;
};

export async function sendAndConfirm(
  signedXdr: string,
  o: SendOptions = {},
): Promise<{ hash: string; returnValue?: xdr.ScVal; feeStroops?: bigint }> {
  const s = o.server ?? server();
  const sleep = o.sleep ?? ((ms: number) => new Promise<void>((done) => setTimeout(done, ms)));
  const tx = TransactionBuilder.fromXDR(signedXdr, config.networkPassphrase) as Transaction;
  const hash = tx.hash().toString("hex");
  const validUntil = Number(tx.timeBounds?.maxTime ?? 0);
  if (!validUntil) throw new Error("Refusing to send a transaction without an end time.");

  o.beforeSend?.(hash, validUntil);
  try {
    const sent = await s.sendTransaction(tx);
    if (sent.status === "ERROR" || sent.status === "TRY_AGAIN_LATER") {
      const code = sent.errorResult?.result().switch().name ?? sent.status;
      throw new TxDidNotHappenError(`The network did not accept it (${code}).`);
    }
  } catch (e) {
    if (e instanceof TxDidNotHappenError) throw e;
    console.warn("send: no clear answer, checking the network instead:", e); // it may have arrived
  }

  const step = 1500;
  for (let waited = 0; waited < (o.maxWaitMs ?? 240_000); waited += step) {
    await sleep(step);
    let state: TxState;
    try {
      state = await txState(hash, validUntil, s);
    } catch (e) {
      console.warn("check:", e); // offline for a moment: keep checking
      continue;
    }
    if (state.kind === "confirmed") return { hash, returnValue: state.returnValue, feeStroops: state.feeStroops };
    if (state.kind === "failed") throw new TxDidNotHappenError("The network ran it, but it failed.");
    if (state.kind === "expired") throw new TxDidNotHappenError("It took too long, so it expired.");
    if (state.kind === "unknown") break;
  }
  throw new TxNotConfirmedError(hash, validUntil);
}
