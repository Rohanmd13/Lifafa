// Create-form rules, kept pure (no DOM, no network) so they are easy to test.
import { config } from "./config";
import { formatUsdc } from "./format";

export const MAX_SHARES = 100; // same limit as the contract

export const EXPIRY_OPTIONS = [
  { seconds: 5 * 60, label: "5 minutes (testing)" },
  { seconds: 60 * 60, label: "1 hour" },
  { seconds: 24 * 60 * 60, label: "24 hours" },
  { seconds: 48 * 60 * 60, label: "48 hours" },
  { seconds: 7 * 24 * 60 * 60, label: "7 days" },
] as const;
export const DEFAULT_EXPIRY_SECONDS = 24 * 60 * 60;

/** "1.5" -> 15000000n (7 decimals). Returns undefined for anything that is not a plain positive amount. */
export function parseUsdc(text: string): bigint | undefined {
  const t = text.trim();
  const match = /^(\d{1,12})(?:\.(\d{1,7}))?$/.exec(t) ?? /^()\.(\d{1,7})$/.exec(t);
  if (!match) return undefined;
  const whole = BigInt(match[1] || "0");
  const fraction = BigInt((match[2] ?? "").padEnd(config.usdc.decimals, "0") || "0");
  return whole * 10n ** BigInt(config.usdc.decimals) + fraction;
}

export type CreateInput = {
  amountPerShare: bigint; // units
  shareCount: number;
  expirySeconds: number;
  total: bigint; // amountPerShare * shareCount, units
};

export type Checked = { ok: true; value: CreateInput } | { ok: false; error: string };

/**
 * Check the form. `balance` is the sender's USDC balance in units, if known;
 * we refuse to ask for a signature if the total is more than that.
 */
export function checkCreateInput(
  amountText: string,
  sharesText: string,
  expirySeconds: number,
  balance?: bigint,
): Checked {
  const amountPerShare = parseUsdc(amountText);
  if (amountPerShare === undefined || amountPerShare <= 0n) {
    return { ok: false, error: "Enter an amount per share, like 1 or 0.5 (up to 7 decimals)." };
  }

  const sharesTrimmed = sharesText.trim();
  if (!/^\d{1,3}$/.test(sharesTrimmed)) {
    return { ok: false, error: `Enter the number of people: a whole number from 1 to ${MAX_SHARES}.` };
  }
  const shareCount = Number(sharesTrimmed);
  if (shareCount < 1 || shareCount > MAX_SHARES) {
    return { ok: false, error: `Number of people must be from 1 to ${MAX_SHARES}.` };
  }

  if (!EXPIRY_OPTIONS.some((o) => o.seconds === expirySeconds)) {
    return { ok: false, error: "Choose how long the lifafa stays open." };
  }

  const total = amountPerShare * BigInt(shareCount);
  if (balance !== undefined && total > balance) {
    return {
      ok: false,
      error: `That needs ${formatUsdc(total)} USDC, but your wallet has ${formatUsdc(balance)} USDC.`,
    };
  }

  return { ok: true, value: { amountPerShare, shareCount, expirySeconds, total } };
}
