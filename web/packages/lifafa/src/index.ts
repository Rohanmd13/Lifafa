import { Buffer } from "buffer";
import { Address } from "@stellar/stellar-sdk";
import {
  AssembledTransaction,
  Client as ContractClient,
  ClientOptions as ContractClientOptions,
  MethodOptions,
  Result,
  Spec as ContractSpec,
} from "@stellar/stellar-sdk/contract";
import type {
  u32,
  i32,
  u64,
  i64,
  u128,
  i128,
  u256,
  i256,
  Option,
  Timepoint,
  Duration,
} from "@stellar/stellar-sdk/contract";
export * from "@stellar/stellar-sdk";
export * as contract from "@stellar/stellar-sdk/contract";
export * as rpc from "@stellar/stellar-sdk/rpc";

if (typeof window !== "undefined") {
  //@ts-ignore Buffer exists
  window.Buffer = window.Buffer || Buffer;
}


export const networks = {
  testnet: {
    networkPassphrase: "Test SDF Network ; September 2015",
    contractId: "CC36252ASJETXEMRK5KDPCIVRG7T3FGIVHSNBNMC7J77HFMWFJTHYCFV",
  }
} as const

export const Errors = {
  1: {message:"InvalidShareCount"},
  2: {message:"InvalidAmount"},
  3: {message:"InvalidExpiry"},
  4: {message:"Overflow"},
  5: {message:"NotFound"},
  6: {message:"Expired"},
  7: {message:"AllClaimed"},
  8: {message:"AlreadyClaimed"},
  9: {message:"SenderCannotClaim"},
  10: {message:"RefundTooEarly"},
  11: {message:"AlreadyRefunded"},
  12: {message:"NothingToRefund"}
}


/**
 * Everything the contract remembers about one lifafa.
 */
export interface Lifafa {
  amount_per_share: i128;
  claimed_count: u32;
  /**
 * Ledger timestamp (unix seconds) at which claims stop and refund opens.
 */
expires_at: u64;
  /**
 * True once the sender has taken back the unclaimed balance.
 */
refunded: boolean;
  sender: string;
  share_count: u32;
}




export interface Client {
  /**
   * Construct and simulate a claim transaction. Returns an `AssembledTransaction` object which will have a `result` field containing the result of the simulation. If this transaction changes contract state, you will need to call `signAndSend()` on the returned object.
   * Claim one share of lifafa `lifafa_id` for `claimer`. Returns the amount paid.
   */
  claim: ({lifafa_id, claimer}: {lifafa_id: u64, claimer: string}, options?: MethodOptions) => Promise<AssembledTransaction<i128>>

  /**
   * Construct and simulate a token transaction. Returns an `AssembledTransaction` object which will have a `result` field containing the result of the simulation. If this transaction changes contract state, you will need to call `signAndSend()` on the returned object.
   * The token (USDC) address this contract was deployed with.
   */
  token: (options?: MethodOptions) => Promise<AssembledTransaction<string>>

  /**
   * Construct and simulate a create transaction. Returns an `AssembledTransaction` object which will have a `result` field containing the result of the simulation. If this transaction changes contract state, you will need to call `signAndSend()` on the returned object.
   * Lock `amount_per_share * share_count` of the token from `sender` and return the new lifafa id.
   * 
   * `expiry` is the claim window in seconds from now; `None` means 24 hours.
   */
  create: ({sender, amount_per_share, share_count, expiry}: {sender: string, amount_per_share: i128, share_count: u32, expiry: Option<u64>}, options?: MethodOptions) => Promise<AssembledTransaction<u64>>

  /**
   * Construct and simulate a refund transaction. Returns an `AssembledTransaction` object which will have a `result` field containing the result of the simulation. If this transaction changes contract state, you will need to call `signAndSend()` on the returned object.
   * After expiry, send the unclaimed balance back to the original sender. Returns the amount.
   * 
   * There is deliberately no recipient parameter: the money can only go to the saved sender.
   */
  refund: ({lifafa_id}: {lifafa_id: u64}, options?: MethodOptions) => Promise<AssembledTransaction<i128>>

  /**
   * Construct and simulate a get_lifafa transaction. Returns an `AssembledTransaction` object which will have a `result` field containing the result of the simulation. If this transaction changes contract state, you will need to call `signAndSend()` on the returned object.
   * Read-only: the current state of a lifafa (used by the web app).
   */
  get_lifafa: ({lifafa_id}: {lifafa_id: u64}, options?: MethodOptions) => Promise<AssembledTransaction<Lifafa>>

}
export class Client extends ContractClient {
  static async deploy<T = Client>(
        /** Constructor/Initialization Args for the contract's `__constructor` method */
        {token}: {token: string},
    /** Options for initializing a Client as well as for calling a method, with extras specific to deploying. */
    options: MethodOptions &
      Omit<ContractClientOptions, "contractId"> & {
        /** The hash of the Wasm blob, which must already be installed on-chain. */
        wasmHash: Buffer | string;
        /** Salt used to generate the contract's ID. Passed through to {@link Operation.createCustomContract}. Default: random. */
        salt?: Buffer | Uint8Array;
        /** The format used to decode `wasmHash`, if it's provided as a string. */
        format?: "hex" | "base64";
      }
  ): Promise<AssembledTransaction<T>> {
    return ContractClient.deploy({token}, options)
  }
  constructor(public readonly options: ContractClientOptions) {
    super(
      new ContractSpec([ "AAAABAAAAAAAAAAAAAAABUVycm9yAAAAAAAADAAAAAAAAAARSW52YWxpZFNoYXJlQ291bnQAAAAAAAABAAAAAAAAAA1JbnZhbGlkQW1vdW50AAAAAAAAAgAAAAAAAAANSW52YWxpZEV4cGlyeQAAAAAAAAMAAAAAAAAACE92ZXJmbG93AAAABAAAAAAAAAAITm90Rm91bmQAAAAFAAAAAAAAAAdFeHBpcmVkAAAAAAYAAAAAAAAACkFsbENsYWltZWQAAAAAAAcAAAAAAAAADkFscmVhZHlDbGFpbWVkAAAAAAAIAAAAAAAAABFTZW5kZXJDYW5ub3RDbGFpbQAAAAAAAAkAAAAAAAAADlJlZnVuZFRvb0Vhcmx5AAAAAAAKAAAAAAAAAA9BbHJlYWR5UmVmdW5kZWQAAAAACwAAAAAAAAAPTm90aGluZ1RvUmVmdW5kAAAAAAw=",
        "AAAAAQAAADNFdmVyeXRoaW5nIHRoZSBjb250cmFjdCByZW1lbWJlcnMgYWJvdXQgb25lIGxpZmFmYS4AAAAAAAAAAAZMaWZhZmEAAAAAAAYAAAAAAAAAEGFtb3VudF9wZXJfc2hhcmUAAAALAAAAAAAAAA1jbGFpbWVkX2NvdW50AAAAAAAABAAAAEZMZWRnZXIgdGltZXN0YW1wICh1bml4IHNlY29uZHMpIGF0IHdoaWNoIGNsYWltcyBzdG9wIGFuZCByZWZ1bmQgb3BlbnMuAAAAAAAKZXhwaXJlc19hdAAAAAAABgAAADpUcnVlIG9uY2UgdGhlIHNlbmRlciBoYXMgdGFrZW4gYmFjayB0aGUgdW5jbGFpbWVkIGJhbGFuY2UuAAAAAAAIcmVmdW5kZWQAAAABAAAAAAAAAAZzZW5kZXIAAAAAABMAAAAAAAAAC3NoYXJlX2NvdW50AAAAAAQ=",
        "AAAABQAAACRFbWl0dGVkIHdoZW4gc29tZW9uZSBjbGFpbXMgYSBzaGFyZS4AAAAAAAAAB0NsYWltZWQAAAAAAQAAAAdjbGFpbWVkAAAAAAQAAAAAAAAACWxpZmFmYV9pZAAAAAAAAAYAAAABAAAAAAAAAAdjbGFpbWVyAAAAABMAAAABAAAAAAAAAAZhbW91bnQAAAAAAAsAAAAAAAAAPUhvdyBtYW55IHNoYXJlcyBoYXZlIGJlZW4gY2xhaW1lZCBzbyBmYXIsIGluY2x1ZGluZyB0aGlzIG9uZS4AAAAAAAANY2xhaW1lZF9jb3VudAAAAAAAAAQAAAAAAAAAAg==",
        "AAAABQAAACFFbWl0dGVkIHdoZW4gYSBsaWZhZmEgaXMgY3JlYXRlZC4AAAAAAAAAAAAAB0NyZWF0ZWQAAAAAAQAAAAdjcmVhdGVkAAAAAAUAAAAAAAAACWxpZmFmYV9pZAAAAAAAAAYAAAABAAAAAAAAAAZzZW5kZXIAAAAAABMAAAABAAAAAAAAABBhbW91bnRfcGVyX3NoYXJlAAAACwAAAAAAAAAAAAAAC3NoYXJlX2NvdW50AAAAAAQAAAAAAAAAAAAAAApleHBpcmVzX2F0AAAAAAAGAAAAAAAAAAI=",
        "AAAABQAAADlFbWl0dGVkIHdoZW4gdGhlIHNlbmRlciB0YWtlcyBiYWNrIHRoZSB1bmNsYWltZWQgYmFsYW5jZS4AAAAAAAAAAAAACFJlZnVuZGVkAAAAAQAAAAhyZWZ1bmRlZAAAAAMAAAAAAAAACWxpZmFmYV9pZAAAAAAAAAYAAAABAAAAAAAAAAZzZW5kZXIAAAAAABMAAAABAAAAAAAAAAZhbW91bnQAAAAAAAsAAAAAAAAAAg==",
        "AAAAAAAAAE1DbGFpbSBvbmUgc2hhcmUgb2YgbGlmYWZhIGBsaWZhZmFfaWRgIGZvciBgY2xhaW1lcmAuIFJldHVybnMgdGhlIGFtb3VudCBwYWlkLgAAAAAAAAVjbGFpbQAAAAAAAAIAAAAAAAAACWxpZmFmYV9pZAAAAAAAAAYAAAAAAAAAB2NsYWltZXIAAAAAEwAAAAEAAAAL",
        "AAAAAAAAADlUaGUgdG9rZW4gKFVTREMpIGFkZHJlc3MgdGhpcyBjb250cmFjdCB3YXMgZGVwbG95ZWQgd2l0aC4AAAAAAAAFdG9rZW4AAAAAAAAAAAAAAQAAABM=",
        "AAAAAAAAAKhMb2NrIGBhbW91bnRfcGVyX3NoYXJlICogc2hhcmVfY291bnRgIG9mIHRoZSB0b2tlbiBmcm9tIGBzZW5kZXJgIGFuZCByZXR1cm4gdGhlIG5ldyBsaWZhZmEgaWQuCgpgZXhwaXJ5YCBpcyB0aGUgY2xhaW0gd2luZG93IGluIHNlY29uZHMgZnJvbSBub3c7IGBOb25lYCBtZWFucyAyNCBob3Vycy4AAAAGY3JlYXRlAAAAAAAEAAAAAAAAAAZzZW5kZXIAAAAAABMAAAAAAAAAEGFtb3VudF9wZXJfc2hhcmUAAAALAAAAAAAAAAtzaGFyZV9jb3VudAAAAAAEAAAAAAAAAAZleHBpcnkAAAAAA+gAAAAGAAAAAQAAAAY=",
        "AAAAAAAAALNBZnRlciBleHBpcnksIHNlbmQgdGhlIHVuY2xhaW1lZCBiYWxhbmNlIGJhY2sgdG8gdGhlIG9yaWdpbmFsIHNlbmRlci4gUmV0dXJucyB0aGUgYW1vdW50LgoKVGhlcmUgaXMgZGVsaWJlcmF0ZWx5IG5vIHJlY2lwaWVudCBwYXJhbWV0ZXI6IHRoZSBtb25leSBjYW4gb25seSBnbyB0byB0aGUgc2F2ZWQgc2VuZGVyLgAAAAAGcmVmdW5kAAAAAAABAAAAAAAAAAlsaWZhZmFfaWQAAAAAAAAGAAAAAQAAAAs=",
        "AAAAAAAAAD9SZWFkLW9ubHk6IHRoZSBjdXJyZW50IHN0YXRlIG9mIGEgbGlmYWZhICh1c2VkIGJ5IHRoZSB3ZWIgYXBwKS4AAAAACmdldF9saWZhZmEAAAAAAAEAAAAAAAAACWxpZmFmYV9pZAAAAAAAAAYAAAABAAAH0AAAAAZMaWZhZmEAAA==",
        "AAAAAAAAAEhSdW5zIG9uY2UsIGF0IGRlcGxveSB0aW1lLiBGaXhlcyB3aGljaCB0b2tlbiB0aGlzIGNvbnRyYWN0IHVzZXMgZm9yZXZlci4AAAANX19jb25zdHJ1Y3RvcgAAAAAAAAEAAAAAAAAABXRva2VuAAAAAAAAEwAAAAA=" ]),
      options
    )
  }
  public readonly fromJSON = {
    claim: this.txFromJSON<i128>,
        token: this.txFromJSON<string>,
        create: this.txFromJSON<u64>,
        refund: this.txFromJSON<i128>,
        get_lifafa: this.txFromJSON<Lifafa>
  }
}