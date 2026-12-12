// Talks to the Lifafa contract through the generated bindings (web/packages/lifafa).
import { Client, Errors, rpc, scValToNative, type Lifafa, type contract } from "lifafa";
import { config } from "./config";
import type { CreateInput } from "./createInput";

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

export type ClaimResult = { amount: bigint; txHash: string };

/**
 * Real `claim`: simulate, ask the claimer's wallet to sign, send via Stellar RPC, wait for the result.
 * Returns the amount the contract paid and the tx hash. `onSigned` lets the page say "Sending…".
 */
export async function claimLifafa(
  lifafaId: bigint,
  claimer: string,
  signTransaction: SignTransaction,
  onSigned?: () => void,
): Promise<ClaimResult> {
  const signAndReport: SignTransaction = async (xdr, opts) => {
    const signed = await signTransaction(xdr, opts);
    onSigned?.();
    return signed;
  };

  const tx = await client(claimer, signAndReport).claim({ lifafa_id: lifafaId, claimer });
  throwIfSimulationFailed(tx); // e.g. someone took the last share a moment ago

  const sent = await tx.signAndSend();
  const txHash = sent.sendTransactionResponse?.hash ?? "";
  const amount = sent.result; // throws if the transaction failed on chain
  return { amount, txHash };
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
