// Talks to the Lifafa contract through the generated bindings (web/packages/lifafa).
import { Client, Errors, rpc, scValToNative, TransactionBuilder, type Lifafa, type Transaction, type contract } from "lifafa";
import { chainNow } from "./chainTime";
import { config } from "./config";
import type { CreateInput } from "./createInput";
import { makeSponsor, SPONSORED_WINDOW_SECONDS, submitClassic } from "./feeSponsor";
import type { KitRelayer } from "./tempRelayer";

export type { Lifafa };
export type SignTransaction = contract.SignTransaction;

function client(sender?: string, signTransaction?: SignTransaction): Client {
  return new Client({
    contractId: config.lifafaContractId,
    networkPassphrase: config.networkPassphrase,
    rpcUrl: config.rpcUrl,
    publicKey: sender,
    signTransaction,
  });
}

/** Careful: if the contract rejects a call (e.g. NotFound), `tx.result` does NOT throw.
 *  It returns an empty error object. The real reason is in the simulation, so check it first. */
function throwIfSimulationFailed(tx: { simulation?: rpc.Api.SimulateTransactionResponse }): void {
  if (tx.simulation && rpc.Api.isSimulationError(tx.simulation)) {
    throw new Error(tx.simulation.error);
  }
}

/** Read one lifafa from testnet (simulation via Stellar RPC; free, no signature). */
export async function getLifafa(lifafaId: bigint): Promise<Lifafa> {
  const tx = await client().get_lifafa({ lifafa_id: lifafaId });
  throwIfSimulationFailed(tx);
  return tx.result;
}

function createArgs(sender: string, input: CreateInput) {
  return {
    sender,
    amount_per_share: input.amountPerShare,
    share_count: input.shareCount,
    expiry: BigInt(input.expirySeconds),
  };
}

/** Dry run of `create` on testnet: nothing is signed or sent. Returns the id it WOULD get. */
export async function simulateCreate(sender: string, input: CreateInput): Promise<bigint> {
  const tx = await client(sender).create(createArgs(sender, input));
  throwIfSimulationFailed(tx);
  return tx.result;
}

/** Dry run of `claim` on testnet: nothing is signed or sent. Returns the amount it WOULD pay,
 *  or throws the contract's refusal (e.g. Error(Contract, #8) = AlreadyClaimed). */
export async function simulateClaim(lifafaId: bigint, claimer: string): Promise<bigint> {
  const tx = await client(claimer).claim({ lifafa_id: lifafaId, claimer });
  throwIfSimulationFailed(tx);
  return tx.result;
}

/** Dry run of `refund` ("Take back") on testnet: nothing is signed or sent. Returns the amount it WOULD
 *  pay back, or throws the contract's refusal (e.g. Error(Contract, #10) = RefundTooEarly). */
export async function simulateRefund(lifafaId: bigint, sender: string): Promise<bigint> {
  const tx = await client(sender).refund({ lifafa_id: lifafaId });
  throwIfSimulationFailed(tx);
  return tx.result;
}

export type RefundResult = { amount: bigint; txHash: string; feeStroops?: bigint };

/**
 * Real `refund` ("Take back"): dry run, the sender's wallet signs, sent through Stellar RPC. The sender
 * pays the network fee. The contract pays the unclaimed money to the original sender only.
 */
export async function refundLifafa(
  lifafaId: bigint,
  sender: string,
  signTransaction: SignTransaction,
  onSigned?: () => void,
): Promise<RefundResult> {
  const signAndReport: SignTransaction = async (xdr, opts) => {
    const signed = await signTransaction(xdr, opts);
    onSigned?.();
    return signed;
  };
  const tx = await client(sender, signAndReport).refund({ lifafa_id: lifafaId });
  throwIfSimulationFailed(tx);
  const sent = await tx.signAndSend();
  const txHash = sent.sendTransactionResponse?.hash ?? "";
  const amount = sent.result; // throws if the transaction failed on chain
  return { amount, txHash, feeStroops: await feeChargedStroops(txHash) };
}

export type CreateResult = { lifafaId: bigint; txHash: string };

/**
 * Real `create`: simulate, ask the wallet to sign, send via Stellar RPC, wait for the result.
 * `onSigned` is called after the wallet has signed (so the page can say "Sending…").
 */
export async function createLifafa(
  sender: string,
  input: CreateInput,
  signTransaction: SignTransaction,
  onSigned?: () => void,
): Promise<CreateResult> {
  const signAndReport: SignTransaction = async (xdr, opts) => {
    const signed = await signTransaction(xdr, opts);
    onSigned?.();
    return signed;
  };

  const tx = await client(sender, signAndReport).create(createArgs(sender, input));
  throwIfSimulationFailed(tx);

  const sent = await tx.signAndSend();
  const txHash = sent.sendTransactionResponse?.hash ?? "";
  const lifafaId = sent.result; // throws if the transaction failed on chain
  return { lifafaId, txHash };
}

export type ClaimResult = {
  amount: bigint;
  txHash: string;
  /** Who paid the network fee (feeSponsor.ts). */
  paidBy: "sponsor" | "you";
  /** What the user paid, in stroops (self-paid only; undefined if it couldn't be read). */
  feeStroops?: bigint;
  /** Why the sponsor wasn't used (self-paid only). */
  why?: string;
};

/**
 * Seconds to give `timeoutInSeconds` so the signed claim is valid for SPONSORED_WINDOW_SECONDS on the
 * NETWORK's clock (Channels refuses more than 60 s ahead; a phone clock can be off).
 */
export function sponsoredTimeout(chainNowSec: number, localNowSec: number): number {
  return Math.max(15, Math.floor(SPONSORED_WINDOW_SECONDS + (chainNowSec - localNowSec)));
}

/** Ask the wallet to sign a transaction XDR; returns the signed XDR, or throws the wallet's error. */
async function signWith(signTransaction: SignTransaction, xdr: string, address: string): Promise<string> {
  const { signedTxXdr, error } = await signTransaction(xdr, { networkPassphrase: config.networkPassphrase, address });
  if (error) throw error instanceof Error ? error : new Error(errorText(error));
  if (!signedTxXdr) throw new Error("The wallet returned no signed transaction.");
  return signedTxXdr;
}

/** Fee charged by a finished transaction, in stroops (undefined if it can't be read). */
export async function feeChargedStroops(txHash: string): Promise<bigint | undefined> {
  try {
    const done = await new rpc.Server(config.rpcUrl).getTransaction(txHash);
    if (done.status !== rpc.Api.GetTransactionStatus.SUCCESS) return undefined;
    return BigInt(done.resultXdr.feeCharged().toString());
  } catch {
    return undefined;
  }
}

/**
 * Real `claim` with a classic wallet.
 * - With a sponsor (OZ Channels): the wallet signs a claim with NO inclusion fee (Channels requires
 *   "transaction fee = resource fee"; its fee bump pays the rest) and a short window (≤ 60 s). Channels
 *   fee-bumps it and pays.
 * - If the sponsor is missing, down, says no (FEE_LIMIT_EXCEEDED, POOL_CAPACITY, any error), or the
 *   approval took too long: that first signed claim can NOT be sent normally (no inclusion fee), so
 *   `onSecondSignature(why)` tells the page to explain, then the wallet signs a normal claim once more
 *   and it is sent through Stellar RPC: the user pays their own fee (SOW fallback).
 * - Without a sponsor at all: one normal signature, the user pays (as before step 7B).
 * `onSigned` lets the page say "Sending…".
 */
export async function claimLifafa(
  lifafaId: bigint,
  claimer: string,
  signTransaction: SignTransaction,
  onSigned?: () => void,
  sponsor: Pick<KitRelayer, "sendXdr"> | null = makeSponsor(),
  onSecondSignature?: (why: string) => void,
): Promise<ClaimResult> {
  const signAndReport: SignTransaction = async (xdr, opts) => {
    const signed = await signTransaction(xdr, opts);
    onSigned?.();
    return signed;
  };
  const args = { lifafa_id: lifafaId, claimer };

  /** A normal claim: the user's account pays the whole fee. */
  const selfPaid = async (why: string): Promise<ClaimResult> => {
    const tx = await client(claimer, signAndReport).claim(args);
    throwIfSimulationFailed(tx); // e.g. someone took the last share a moment ago
    const sent = await tx.signAndSend();
    const txHash = sent.sendTransactionResponse?.hash ?? "";
    const amount = sent.result; // throws if the transaction failed on chain
    return { amount, txHash, paidBy: "you", feeStroops: await feeChargedStroops(txHash), why };
  };

  if (!sponsor) return selfPaid("no sponsor key");

  const tx = await client(claimer, signAndReport).claim(args, {
    fee: "0", // no inclusion fee: Channels' fee bump pays it
    timeoutInSeconds: sponsoredTimeout(chainNow(), Date.now() / 1000),
  });
  throwIfSimulationFailed(tx);
  // First signature, on the assembled transaction AS IT IS. (Not `tx.sign()`: it re-times the
  // transaction and, in this SDK version, counts the resource fee twice, so Channels says FEE_MISMATCH.)
  const built = tx.built!;
  const signedXdr = await signWith(signAndReport, built.toXDR(), claimer);
  const signed = TransactionBuilder.fromXDR(signedXdr, config.networkPassphrase) as Transaction;
  const maxTime = Number(signed.timeBounds?.maxTime ?? 0);

  let selfResult: ClaimResult | undefined;
  const r = await submitClassic({
    signedXdr: signed.toXDR(),
    sponsor: maxTime > 0 && chainNow() >= maxTime - 2 ? null : sponsor,
    noSponsorWhy: "your wallet approval took longer than the sponsor allows",
    sendSelf: async (why) => {
      onSecondSignature?.(why); // the page explains before the wallet asks again
      const res = await selfPaid(why);
      selfResult = res;
      return res.txHash;
    },
  });
  if (r.paidBy === "sponsor") {
    return { amount: await claimedAmount(r.hash), txHash: r.hash, paidBy: "sponsor" };
  }
  return selfResult!;
}
/**
 * Turn "Error(Contract, #5)" into "NotFound" for READ calls on the Lifafa contract.
 * Do not use for create: the USDC token contract has its own error numbers that overlap ours.
 */
export function contractErrorName(err: unknown): string | undefined {
  const match = /Error\(Contract, #(\d+)\)/.exec(errorText(err));
  if (!match) return undefined;
  const code = Number(match[1]) as keyof typeof Errors;
  return Errors[code]?.message;
}

/** Wallets throw Errors, strings, or plain { code, message } objects. Get readable text from any. */
export function errorText(err: unknown): string {
  if (err instanceof Error) return err.message;
  if (typeof err === "string") return err;
  if (err && typeof err === "object" && "message" in err) return String((err as { message: unknown }).message);
  return String(err);
}

/** True when the person said no in their wallet (wording differs between wallets). */
export function isUserRejection(err: unknown): boolean {
  return /reject|denied|declin|cancel/i.test(errorText(err));
}

/** A claim call ready for a passkey wallet to sign: the contract call and its unsigned
 *  authorizations, as base64 XDR (plain text, so any Stellar SDK copy can read them).
 *  This is a dry run on testnet: it throws the contract's refusal (e.g. AlreadyClaimed). */
export type ClaimCall = { func: string; auth: string[]; amount: bigint };

export async function prepareClaimCall(lifafaId: bigint, claimer: string): Promise<ClaimCall> {
  // No source account: the dry run only needs the claimer's authorization, not a fee payer.
  const tx = await client().claim({ lifafa_id: lifafaId, claimer });
  throwIfSimulationFailed(tx);
  const op = tx.built?.operations[0];
  if (!op || op.type !== "invokeHostFunction") throw new Error("claim dry run returned no contract call");
  const auth = tx.simulationData.result.auth.map((entry) => entry.toXDR("base64"));
  return { func: op.func.toXDR("base64"), auth, amount: tx.result };
}

/** The amount a finished claim transaction paid (its return value), read from Stellar RPC. */
export async function claimedAmount(txHash: string): Promise<bigint> {
  const done = await new rpc.Server(config.rpcUrl).getTransaction(txHash);
  if (done.status !== rpc.Api.GetTransactionStatus.SUCCESS || !done.returnValue) {
    throw new Error(`claim transaction ${txHash} is ${done.status}`);
  }
  return BigInt(scValToNative(done.returnValue));
}
