// =====================================================================================
// TESTNET-ONLY BACKUP (since step 7B). The main fee payer is the sponsor, OZ Stellar Channels
// (feeSponsor.ts). This is used ONLY when Channels fails, for passkey wallets, and only on testnet.
// It cannot exist on mainnet (Friendbot is testnet-only).
// =====================================================================================
//
// Why this exists: every Stellar transaction needs a small fee in XLM, paid by a normal
// G... account. A new passkey ("Claim with fingerprint") wallet is a C... contract and has
// no XLM, so someone else must pay. Normally the sponsor (OZ Channels) pays. As a TESTNET-ONLY
// backup when Channels fails, the person's OWN browser makes a throwaway testnet account, fills it once with free test XLM from
// Friendbot, and uses it only to pay fees.
//
// Safety rules (do not loosen):
// - The secret key is created here, in the browser, and lives only in this module's memory
//   (a closure). It is never exported, never saved (no localStorage / sessionStorage /
//   cookies / IndexedDB), never logged, and never sent anywhere. Only its PUBLIC address
//   goes to Friendbot. It is used for one thing: signing transactions as fee payer.
// - Closing or reloading the tab forgets it. The account only ever holds play-money XLM.
// - Refuses to run unless the network is Stellar TESTNET.
//
// Swapping it out later: the rest of the app only uses getFeePayerAddress() and
// signAsFeePayer(tx). A relayer-based version just has to provide the same two functions.

import { Keypair } from "lifafa";
import { config } from "./config";
import { fundWithFriendbot, type FriendbotOutcome } from "./onboarding";

const TESTNET_PASSPHRASE = "Test SDF Network ; September 2015";

/** Shown to the person when Friendbot is down or rate-limited. */
export const FUNDING_FAILED_MESSAGE =
  "Couldn't get free test XLM right now, please try again in a minute.";

/** An error whose message is safe and simple enough to show on screen. */
export class FeePayerError extends Error {
  constructor(
    message: string,
    /** Technical detail for developers (never contains the secret). */
    readonly detail?: string,
  ) {
    super(message);
    this.name = "FeePayerError";
  }
}

/** The minimum a transaction needs for us to sign it (works across stellar-sdk copies). */
export interface SignableTx {
  readonly source: string;
  readonly networkPassphrase: string;
  sign(...keypairs: Keypair[]): void;
}

export interface FeePayer {
  /** The fee payer's public G... address. Funds it from Friendbot the first time only. */
  getFeePayerAddress(): Promise<string>;
  /** Adds the fee payer's signature to `tx` (which must use the fee payer as its source). */
  signAsFeePayer<T extends SignableTx>(tx: T): Promise<T>;
}

export interface FeePayerOptions {
  networkPassphrase?: string;
  /** Asks Friendbot to fund an address. Replaced by a fake in unit tests. */
  fund?: (address: string) => Promise<FriendbotOutcome>;
  /** Makes the throwaway keypair. Replaced in unit tests. */
  makeKeypair?: () => Keypair;
}

function assertTestnet(passphrase: string): void {
  if (passphrase !== TESTNET_PASSPHRASE) {
    throw new FeePayerError(
      "The temporary fee payer only works on Stellar testnet.",
      `refused network passphrase: ${passphrase}`,
    );
  }
}

/** Makes one fee payer. The app uses the single shared one below; tests make their own. */
export function createTempFeePayer(options: FeePayerOptions = {}): FeePayer {
  const passphrase = options.networkPassphrase ?? config.networkPassphrase;
  const fund = options.fund ?? fundWithFriendbot;
  const makeKeypair = options.makeKeypair ?? (() => Keypair.random());

  let keypair: Keypair | undefined; // the secret: only ever in this variable
  let funded: Promise<string> | undefined; // shared, so two quick clicks call Friendbot once

  async function fundOnce(address: string): Promise<string> {
    let outcome: FriendbotOutcome;
    try {
      outcome = await fund(address);
    } catch (e) {
      throw new FeePayerError(FUNDING_FAILED_MESSAGE, `Friendbot unreachable: ${String(e)}`);
    }
    if (!outcome.ok) throw new FeePayerError(FUNDING_FAILED_MESSAGE, outcome.reason);
    return address;
  }

  async function getFeePayerAddress(): Promise<string> {
    assertTestnet(passphrase);
    keypair ??= makeKeypair();
    if (!funded) {
      const attempt = fundOnce(keypair.publicKey());
      funded = attempt;
      // If funding failed, forget the attempt so the next tap can try again.
      attempt.catch(() => {
        if (funded === attempt) funded = undefined;
      });
    }
    return funded;
  }

  return {
    getFeePayerAddress,

    async signAsFeePayer(tx) {
      assertTestnet(passphrase);
      assertTestnet(tx.networkPassphrase);
      const address = await getFeePayerAddress();
      if (tx.source !== address) {
        throw new FeePayerError(
          "Something went wrong preparing the transaction. Please try again.",
          `fee payer only signs its own transactions (source ${tx.source}, fee payer ${address})`,
        );
      }
      tx.sign(keypair!);
      return tx;
    },
  };
}

// One fee payer per browser tab: funded once, reused for every claim until the tab closes.
const tabFeePayer = createTempFeePayer();

export const getFeePayerAddress = (): Promise<string> => tabFeePayer.getFeePayerAddress();
export const signAsFeePayer = <T extends SignableTx>(tx: T): Promise<T> =>
  tabFeePayer.signAsFeePayer(tx);
