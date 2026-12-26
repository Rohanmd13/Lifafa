import { describe, expect, it } from "vitest";
import { greetingFromHash } from "./greeting";
import { shareLink } from "./router";
import {
  chromeIntentUrl,
  debugEnabled,
  debugLine,
  detectBrowser,
  classifyPasskeyFailure,
  FAST_FAIL_MS,
  NO_PROMPT_HINT,
  openElsewhereMessage,
  passkeysBlockedHere,
} from "./browserCheck";

// Real-looking user agents for each case.
const UA = {
  iosSafari:
    "Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1",
  iosChrome:
    "Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/126.0.6478.54 Mobile/15E148 Safari/604.1",
  iosTelegramBare:
    "Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148",
  iosTelegramNamed:
    "Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1 Telegram-iOS/11.2",
  iosFacebook:
    "Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 [FBAN/FBIOS;FBAV/470.0.0.40.97]",
  iosInstagram:
    "Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 Instagram 340.0.3.18.115",
  iosWhatsApp:
    "Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1 WhatsApp/24.12",
  androidChrome:
    "Mozilla/5.0 (Linux; Android 14; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Mobile Safari/537.36",
  androidTelegram:
    "Mozilla/5.0 (Linux; Android 14; Pixel 7 Build/AP2A; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/126.0.0.0 Mobile Safari/537.36 Telegram-Android/11.0.0",
  androidWebView:
    "Mozilla/5.0 (Linux; Android 14; Pixel 7 Build/AP2A; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/126.0.0.0 Mobile Safari/537.36",
  windowsChrome:
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36",
};

describe("detectBrowser", () => {
  it("real Safari and Chrome on iPhone are not in-app", () => {
    expect(detectBrowser(UA.iosSafari)).toEqual({ os: "ios", inApp: false });
    expect(detectBrowser(UA.iosChrome)).toEqual({ os: "ios", inApp: false });
  });

  it("iPhone web view without a Safari/ token is in-app (Telegram's browser)", () => {
    expect(detectBrowser(UA.iosTelegramBare)).toEqual({ os: "ios", inApp: true });
  });

  it("iPhone app browsers that name themselves are in-app, with the app's name", () => {
    expect(detectBrowser(UA.iosTelegramNamed)).toEqual({ os: "ios", inApp: true, appName: "Telegram" });
    expect(detectBrowser(UA.iosFacebook)).toEqual({ os: "ios", inApp: true, appName: "Facebook" });
    expect(detectBrowser(UA.iosInstagram)).toEqual({ os: "ios", inApp: true, appName: "Instagram" });
    expect(detectBrowser(UA.iosWhatsApp)).toEqual({ os: "ios", inApp: true, appName: "WhatsApp" });
  });

  it("Android Chrome is not in-app; Telegram and other web views are", () => {
    expect(detectBrowser(UA.androidChrome)).toEqual({ os: "android", inApp: false });
    expect(detectBrowser(UA.androidTelegram)).toEqual({ os: "android", inApp: true, appName: "Telegram" });
    expect(detectBrowser(UA.androidWebView)).toEqual({ os: "android", inApp: true });
  });

  it("a laptop browser is 'other', not in-app", () => {
    expect(detectBrowser(UA.windowsChrome)).toEqual({ os: "other", inApp: false });
  });
});

describe("passkeysBlockedHere", () => {
  it("blocks only iPhone in-app browsers", () => {
    expect(passkeysBlockedHere(detectBrowser(UA.iosTelegramBare))).toBe(true);
    expect(passkeysBlockedHere(detectBrowser(UA.iosSafari))).toBe(false);
    expect(passkeysBlockedHere(detectBrowser(UA.iosChrome))).toBe(false);
    // Android Telegram worked in the phone check, so fingerprint stays on there.
    expect(passkeysBlockedHere(detectBrowser(UA.androidTelegram))).toBe(false);
  });
});

describe("classifyPasskeyFailure", () => {
  const safari = detectBrowser(UA.iosSafari); // Telegram's iPhone browser may look exactly like this
  const N = "NotAllowedError";

  it("iPhone: a NotAllowedError faster than 1.5 s is a blocked browser, even if it looks like Safari", () => {
    expect(classifyPasskeyFailure(N, 40, safari)).toBe("blocked");
    expect(classifyPasskeyFailure(N, FAST_FAIL_MS - 1, safari)).toBe("blocked");
  });

  it("iPhone: a slower NotAllowedError may be a real cancel: cancel message + hint", () => {
    expect(classifyPasskeyFailure(N, FAST_FAIL_MS, safari)).toBe("phoneCancel");
    expect(classifyPasskeyFailure(N, 6000, safari)).toBe("phoneCancel");
    expect(classifyPasskeyFailure(N, undefined, safari)).toBe("phoneCancel");
  });

  it("iPhone in-app by user agent: blocked whatever the time", () => {
    expect(classifyPasskeyFailure(N, 9000, detectBrowser(UA.iosTelegramBare))).toBe("blocked");
  });

  it("Android: never blocked by time (fast cancels are normal there), but always gets the hint", () => {
    expect(classifyPasskeyFailure(N, 40, detectBrowser(UA.androidChrome))).toBe("phoneCancel");
    expect(classifyPasskeyFailure(N, 40, detectBrowser(UA.androidTelegram))).toBe("phoneCancel");
  });

  it("laptop, or any other error: the normal message", () => {
    expect(classifyPasskeyFailure(N, 40, detectBrowser(UA.windowsChrome))).toBe("other");
    expect(classifyPasskeyFailure("TypeError", 40, safari)).toBe("other");
    expect(classifyPasskeyFailure(undefined, 40, safari)).toBe("other");
  });

  it("the phone hint never says only 'try again'", () => {
    expect(NO_PROMPT_HINT).toBe("No Face ID or fingerprint prompt appeared? Open this page in Safari or Chrome.");
  });
});

describe("openElsewhereMessage", () => {
  it("names the app and Safari on iPhone", () => {
    expect(openElsewhereMessage(detectBrowser(UA.iosTelegramNamed))).toBe(
      "Telegram's browser can't use Face ID. Tap ⋯ → Open in Safari, or copy the link.",
    );
    expect(openElsewhereMessage(detectBrowser(UA.iosTelegramBare))).toBe(
      "This app's browser can't use Face ID. Tap ⋯ → Open in Safari, or copy the link.",
    );
  });

  it("found by a too-fast failure (user agent looks like Safari): still 'This app's browser'", () => {
    expect(openElsewhereMessage(detectBrowser(UA.iosSafari), true)).toBe(
      "This app's browser can't use Face ID. Tap ⋯ → Open in Safari, or copy the link.",
    );
  });

  it("points to Chrome on Android", () => {
    expect(openElsewhereMessage(detectBrowser(UA.androidTelegram))).toMatch(/^Telegram's browser .*Open in Chrome/);
  });
});
describe("chromeIntentUrl", () => {
  it("opens the same lifafa page in Chrome, with a normal-link fallback", () => {
    expect(chromeIntentUrl("https://lifafa-orcin.vercel.app/l/5")).toBe(
      "intent://lifafa-orcin.vercel.app/l/5#Intent;scheme=https;package=com.android.chrome;" +
        "S.browser_fallback_url=https%3A%2F%2Flifafa-orcin.vercel.app%2Fl%2F5;end",
    );
  });

  it("keeps the query (e.g. ?debug=1) and drops a #hash that is not a greeting", () => {
    const url = chromeIntentUrl("https://lifafa-orcin.vercel.app/l/12?debug=1#x");
    expect(url.startsWith("intent://lifafa-orcin.vercel.app/l/12?debug=1#Intent;")).toBe(true);
    expect(url).toContain(encodeURIComponent("https://lifafa-orcin.vercel.app/l/12?debug=1"));
    expect(url).not.toContain("#x");
  });

  /** What Android does (Intent.parseUri): the options start at the last "#"; everything before is the link. */
  const android = (url: string) => {
    const i = url.lastIndexOf("#");
    expect(url.startsWith("#Intent;", i)).toBe(true);
    const options = url.slice(i + "#Intent;".length).split(";");
    const fallback = options.find((o) => o.startsWith("S.browser_fallback_url="))!.split("=")[1];
    return { opens: url.slice(0, i).replace(/^intent:/, "https:"), fallback: decodeURIComponent(fallback), options };
  };

  it("keeps the greeting, both in Chrome and in the fallback link", () => {
    const text = "Happy Diwali! #1 family; love & hugs 🪔";
    const link = shareLink(11, "https://lifafa-orcin.vercel.app", "diwali", text);
    const a = android(chromeIntentUrl(link));
    expect(a.opens).toBe(link);
    expect(a.fallback).toBe(link);
    expect(greetingFromHash(new URL(a.opens).hash)).toBe(text);
  });

  it("an edited link can't slip its own Android options in", () => {
    const a = android(chromeIntentUrl("https://lifafa-orcin.vercel.app/l/5#g=hi#Intent;package=evil.app;end"));
    expect(a.options.filter((o) => o.startsWith("package="))).toEqual(["package=com.android.chrome"]);
    expect(a.opens.split("#")).toHaveLength(2);
    expect(a.opens).not.toContain(";");
  });
});

describe("debug line", () => {
  it("is on only with ?debug=1", () => {
    expect(debugEnabled("?debug=1")).toBe(true);
    expect(debugEnabled("?x=2&debug=1")).toBe(true);
    expect(debugEnabled("")).toBe(false);
    expect(debugEnabled("?debug=0")).toBe(false);
  });

  it("shows detection, passkey support, last error and the user agent", () => {
    const line = debugLine({
      ua: UA.iosTelegramBare,
      info: detectBrowser(UA.iosTelegramBare),
      publicKeyCredential: true,
      platformAuthenticator: true,
      lastErrorName: "NotAllowedError",
      lastPromptMs: 41.6,
      commit: "f90687c",
    });
    expect(line).toBe(
      "Build: f90687c · Detected: ios in-app · PublicKeyCredential: yes · Platform authenticator: yes · " +
        `Last passkey error: NotAllowedError after 42 ms · User agent: ${UA.iosTelegramBare}`,
    );
    expect(debugLine({ ua: "x", info: detectBrowser("x"), publicKeyCredential: false, commit: "unknown" })).toContain(
      "Detected: other browser · PublicKeyCredential: no · Platform authenticator: unknown · Last passkey error: none",
    );
  });
});
