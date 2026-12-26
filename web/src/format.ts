import { config } from "./config";

const SCALE = 10n ** BigInt(config.usdc.decimals); // 1 USDC = 10_000_000 units

/** 15000000n -> "1.5", 10000000n -> "1", 1n -> "0.0000001" */
export function formatUsdc(units: bigint): string {
  const negative = units < 0n;
  const abs = negative ? -units : units;
  const whole = abs / SCALE;
  const fraction = (abs % SCALE).toString().padStart(config.usdc.decimals, "0").replace(/0+$/, "");
  return `${negative ? "-" : ""}${whole}${fraction ? "." + fraction : ""}`;
}

/** Unix seconds -> readable local date/time. */
export function formatTime(unixSeconds: bigint | number): string {
  return new Date(Number(unixSeconds) * 1000).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" });
}

/** Short date for lists: the time if it is today, else "28 Dec" (with the year if it isn't this one). */
export function formatDay(unixSeconds: bigint | number, nowSeconds: number): string {
  const [d, now] = [new Date(Number(unixSeconds) * 1000), new Date(nowSeconds * 1000)];
  if (d.toDateString() === now.toDateString()) return d.toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" });
  const year = d.getFullYear() === now.getFullYear() ? undefined : "numeric";
  return d.toLocaleDateString(undefined, { day: "numeric", month: "short", year });
}

export function shortAddress(address: string): string {
  return address.length > 12 ? `${address.slice(0, 5)}…${address.slice(-5)}` : address;
}
