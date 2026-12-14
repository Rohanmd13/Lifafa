// Which browser is this page running in, and can it use passkeys (fingerprint / Face ID)?
//
// Phone checks (step 6, EVIDENCE.md): inside Telegram's built-in browser on iPhone, iOS never shows
// Face ID; the browser just answers "NotAllowedError", which looks exactly like the person tapping
// Cancel. So on iPhone, inside an app's built-in browser, we say "open it in Safari" instead of
// "cancelled, try again". Real Safari and Chrome keep the normal "cancelled" message.
// Everything here only reads the user agent text; nothing is sent anywhere.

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

/** A passkey error that means "this browser can't do it", not "the person cancelled". */
export function isInAppBlock(errorName: string | undefined, info: BrowserInfo): boolean {
  return errorName === "NotAllowedError" && passkeysBlockedHere(info);
}

/** What to tell someone whose browser can't use passkeys. */
export function openElsewhereMessage(info: BrowserInfo): string {
  const where = info.appName ? `${info.appName}'s browser` : info.inApp ? "This app's browser" : "This browser";
  if (info.os === "ios") {
    return `${where} can't use Face ID or fingerprint. Tap ⋯ → Open in Safari, or copy the link and open it in Safari.`;
  }
  if (info.os === "android") {
    return `${where} can't use fingerprint wallets. Tap "Open in Chrome" (or ⋮ → Open in Chrome), or copy the link.`;
  }
  return `${where} can't use fingerprint wallets. Copy the link and open it in Chrome or Safari.`;
}

/**
 * Android link that opens the same page in Chrome. If Chrome isn't installed, Android opens the
 * normal link instead (browser_fallback_url). Keeps the path and query (so the lifafa ID stays).
 */
export function chromeIntentUrl(href: string): string {
  const u = new URL(href);
  const fallback = `${u.origin}${u.pathname}${u.search}`;
  return (
    `intent://${u.host}${u.pathname}${u.search}` +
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
}

/** The ?debug=1 line, one fact per part, for a screenshot. */
export function debugLine(f: DebugFacts): string {
  const yesNo = (v: boolean | undefined) => (v === undefined ? "unknown" : v ? "yes" : "no");
  const detected = `${f.info.os}${f.info.inApp ? ` in-app${f.info.appName ? ` (${f.info.appName})` : ""}` : " browser"}`;
  return [
    `Detected: ${detected}`,
    `PublicKeyCredential: ${yesNo(f.publicKeyCredential)}`,
    `Platform authenticator: ${yesNo(f.platformAuthenticator)}`,
    `Last passkey error: ${f.lastErrorName || "none"}`,
    `User agent: ${f.ua}`,
  ].join(" · ");
}
