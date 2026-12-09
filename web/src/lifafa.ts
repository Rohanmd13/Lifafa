// Talks to the Lifafa contract through the generated bindings (web/packages/lifafa).
import { Client, Errors, rpc, type Lifafa } from "lifafa";
import { config } from "./config";

export type { Lifafa };

/** Read-only client: no wallet needed, nothing is signed or sent. */
function readClient(): Client {
  return new Client({
    contractId: config.lifafaContractId,
    networkPassphrase: config.networkPassphrase,
    rpcUrl: config.rpcUrl,
  });
}

/** Read one lifafa from testnet (runs a simulation via Stellar RPC; free, no signature). */
export async function getLifafa(lifafaId: bigint): Promise<Lifafa> {
  const tx = await readClient().get_lifafa({ lifafa_id: lifafaId });
  // Careful: if the contract rejects the call (e.g. NotFound), `tx.result` does NOT throw.
  // It returns an empty error object. The real reason is in the simulation, so check it first.
  if (tx.simulation && rpc.Api.isSimulationError(tx.simulation)) {
    throw new Error(tx.simulation.error);
  }
  return tx.result;
}

/** Turn "Error(Contract, #5)" into "NotFound" so people see something readable. */
export function contractErrorName(err: unknown): string | undefined {
  const text = err instanceof Error ? err.message : String(err);
  const match = /Error\(Contract, #(\d+)\)/.exec(text);
  if (!match) return undefined;
  const code = Number(match[1]) as keyof typeof Errors;
  return Errors[code]?.message;
}
