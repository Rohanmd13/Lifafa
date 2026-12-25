// Which browser is this page running in, and can it use passkeys (fingerprint / Face ID)?
//
// Phone checks (step 6, EVIDENCE.md): inside Telegram's built-in browser on iPhone, iOS never shows
// Face ID; the browser just answers "NotAllowedError", which looks exactly like the person tapping
// Cancel. So on iPhone, inside an app's built-in browser, we say "open it in Safari" instead of
// "cancelled, try again". Real Safari and Chrome keep the normal "cancelled" message.
// Everything here only reads the user agent text; nothing is sent anywhere.

import { greetingFromHash, greetingHash } from "./greeting";

export type PhoneOs = "ios" | "android" | "other";

export interface BrowserInfo {
  os: PhoneOs;
  /** True inside an app's built-in browser (Telegram, WhatsApp, Facebook, Instagram, other web views). */
  inApp: boolean;
  /** The app's name, when the user agent says it. */
  appName?: string;
}

const APPS: [RegExp, string][] = [
  [/Telegram/i, "Telegram"],
  [/WhatsApp/i, "WhatsApp"],
  [/FBAN|FBAV/, "Facebook"],
  [/Instagram/i, "Instagram"],
];

export function detectBrowser(ua: string): BrowserInfo {
  const os: PhoneOs = /iPhone|iPad|iPod/.test(ua) ? "ios" : /Android/.test(ua) ? "android" : "other";
  const appName = APPS.find(([re]) => re.test(ua))?.[1];
  let inApp = appName !== undefined;
  // iPhone: Safari, Chrome, Firefox and Edge all say "Safari/…"; a bare app web view does not.
  if (os === "ios" && /AppleWebKit/.test(ua) && !/Safari\//.test(ua)) inApp = true;
  // Android: a web view inside an app says "; wv)".
  if (os === "android" && /; wv\)/.test(ua)) inApp = true;
  return appName ? { os, inApp, appName } : { os, inApp };
}

/** iPhone + an app's built-in browser: Face ID never appears there, so don't offer it. */
export function passkeysBlockedHere(info: BrowserInfo): boolean {
  return info.os === "ios" && info.inApp;
}

/** A NotAllowedError faster than this on iPhone means no Face ID sheet could have appeared. */
export const FAST_FAIL_MS = 1500;

/** Added to every "cancelled" message on a phone, so it never says only "try again". */
export const NO_PROMPT_HINT = "No Face ID or fingerprint prompt appeared? Open this page in Safari or Chrome.";

/**
 * What a failed passkey call means:
 * - "blocked": this browser can't use passkeys (iPhone in-app browser by user agent, or on iPhone a
 *   NotAllowedError in under FAST_FAIL_MS: too fast for anyone to have seen Face ID and cancelled).
 * - "phoneCancel": a NotAllowedError on a phone that may be a real cancel: show the cancel message
 *   plus NO_PROMPT_HINT.
 * - "other": anything else; the normal message.
 * Works without the user agent naming the app (Telegram's iPhone browser may look like Safari).
 */
export type FailureKind = "blocked" | "phoneCancel" | "other";

export function classifyPasskeyFailure(
  errorName: string | undefined,
  promptMs: number | undefined,
  info: BrowserInfo,
): FailureKind {
  if (errorName !== "NotAllowedError") return "other";
  if (passkeysBlockedHere(info)) return "blocked";
  if (info.os === "ios" && promptMs !== undefined && promptMs < FAST_FAIL_MS) return "blocked";
  if (info.os === "ios" || info.os === "android") return "phoneCancel";
  return "other";
}

/**
 * What to tell someone whose browser can't use passkeys. `inAppBrowser`: we know (from the user
 * agent or a too-fast failure) that this is an app's built-in browser.
 */
export function openElsewhereMessage(info: BrowserInfo, inAppBrowser = info.inApp): string {
  const where = info.appName ? `${info.appName}'s browser` : inAppBrowser ? "This app's browser" : "This browser";
  if (info.os === "ios") {
    return `${where} can't use Face ID. Tap ⋯ → Open in Safari, or copy the link.`;
  }
  if (info.os === "android") {
    return `${where} can't use fingerprint wallets. Tap "Open in Chrome" (or ⋮ → Open in Chrome), or copy the link.`;
  }
  return `${where} can't use fingerprint wallets. Copy the link and open it in Chrome or Safari.`;
}
/**
 * Android link that opens the same page in Chrome. If Chrome isn't installed, Android opens the
 * normal link instead (browser_fallback_url). Keeps the path, the query and the greeting ("#g=…").
 * Android reads its options after the LAST "#", so a "#" before them is fine. The greeting is cleaned and
 * re-encoded first (no raw "#" or ";"), so an edited link can't add its own options here.
 */
export function chromeIntentUrl(href: string): string {
  const u = new URL(href);
  const page = `${u.pathname}${u.search}${greetingHash(greetingFromHash(u.hash))}`;
  const fallback = `${u.origin}${page}`;
  return (
    `intent://${u.host}${page}` +
    `#Intent;scheme=${u.protocol.replace(":", "")};package=com.android.chrome;` +
    `S.browser_fallback_url=${encodeURIComponent(fallback)};end`
  );
}

/** True when the page was opened with ?debug=1. */
export function debugEnabled(search: string): boolean {
  return new URLSearchParams(search).get("debug") === "1";
}

export interface DebugFacts {
  ua: string;
  info: BrowserInfo;
  publicKeyCredential: boolean;
  /** isUserVerifyingPlatformAuthenticatorAvailable(): undefined while unknown or not supported. */
  platformAuthenticator?: boolean;
  lastErrorName?: string;
  /** How long the last passkey call took, in ms. */
  lastPromptMs?: number;
  /** The commit this build was made from. */
  commit: string;
}

/** The ?debug=1 line, one fact per part, for a screenshot. */
export function debugLine(f: DebugFacts): string {
  const yesNo = (v: boolean | undefined) => (v === undefined ? "unknown" : v ? "yes" : "no");
  const detected = `${f.info.os}${f.info.inApp ? ` in-app${f.info.appName ? ` (${f.info.appName})` : ""}` : " browser"}`;
  return [
    `Build: ${f.commit}`,
    `Detected: ${detected}`,
    `PublicKeyCredential: ${yesNo(f.publicKeyCredential)}`,
    `Platform authenticator: ${yesNo(f.platformAuthenticator)}`,
    `Last passkey error: ${f.lastErrorName || "none"}${f.lastPromptMs !== undefined ? ` after ${Math.round(f.lastPromptMs)} ms` : ""}`,
    `User agent: ${f.ua}`,
  ].join(" · ");
}
