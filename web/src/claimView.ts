// What the claim page should say about a lifafa, decided from get_lifafa + the network's time.
// Pure (no DOM, no network), so it is easy to test. Mirrors the contract's claim() rules:
// claims stop when ledger time >= expires_at, or when claimed_count >= share_count.
import type { Lifafa } from "./lifafa";

export type ClaimView =
  | { kind: "open"; sharesLeft: number; secondsLeft: number }
  | { kind: "allClaimed" } // still before expiry, but every share is taken
  | { kind: "expired"; sharesLeft: number } // time is up (sender can take back what is left)
  | { kind: "takenBack" }; // sender already took back the unclaimed money

export function claimView(l: Lifafa, nowSeconds: number): ClaimView {
  const sharesLeft = Math.max(0, l.share_count - l.claimed_count);
  const expiresAt = Number(l.expires_at);

  if (l.refunded) return { kind: "takenBack" };
  if (nowSeconds >= expiresAt) {
    return sharesLeft === 0 ? { kind: "allClaimed" } : { kind: "expired", sharesLeft };
  }
  if (sharesLeft === 0) return { kind: "allClaimed" };
  return { kind: "open", sharesLeft, secondsLeft: expiresAt - nowSeconds };
}

/** 90061 -> "1d 1h", 15120 -> "4h 12m", 725 -> "12m 5s", 45 -> "45s" */
export function formatTimeLeft(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  const d = Math.floor(s / 86_400);
  const h = Math.floor((s % 86_400) / 3_600);
  const m = Math.floor((s % 3_600) / 60);
  const sec = s % 60;
  if (d > 0) return `${d}d ${h}h`;
  if (h > 0) return `${h}h ${m}m`;
  if (m > 0) return `${m}m ${sec}s`;
  return `${sec}s`;
}
