import { describe, expect, it } from "vitest";
import {
  chromeIntentUrl,
  debugEnabled,
  debugLine,
  detectBrowser,
  isInAppBlock,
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

describe("passkeysBlockedHere / isInAppBlock", () => {
  it("blocks only iPhone in-app browsers", () => {
    expect(passkeysBlockedHere(detectBrowser(UA.iosTelegramBare))).toBe(true);
    expect(passkeysBlockedHere(detectBrowser(UA.iosSafari))).toBe(false);
    expect(passkeysBlockedHere(detectBrowser(UA.iosChrome))).toBe(false);
    // Android Telegram worked in the phone check, so fingerprint stays on there.
    expect(passkeysBlockedHere(detectBrowser(UA.androidTelegram))).toBe(false);
  });

  it("NotAllowedError in an iPhone app browser is a block, not a cancel", () => {
    expect(isInAppBlock("NotAllowedError", detectBrowser(UA.iosTelegramBare))).toBe(true);
  });

  it("a real cancel in Safari, Chrome or Android Telegram stays a cancel", () => {
    expect(isInAppBlock("NotAllowedError", detectBrowser(UA.iosSafari))).toBe(false);
    expect(isInAppBlock("NotAllowedError", detectBrowser(UA.iosChrome))).toBe(false);
    expect(isInAppBlock("NotAllowedError", detectBrowser(UA.androidChrome))).toBe(false);
    expect(isInAppBlock("NotAllowedError", detectBrowser(UA.androidTelegram))).toBe(false);
  });

  it("other errors are not a block", () => {
    expect(isInAppBlock(undefined, detectBrowser(UA.iosTelegramBare))).toBe(false);
    expect(isInAppBlock("TypeError", detectBrowser(UA.iosTelegramBare))).toBe(false);
  });
});

describe("openElsewhereMessage", () => {
  it("names the app and Safari on iPhone", () => {
    expect(openElsewhereMessage(detectBrowser(UA.iosTelegramNamed))).toBe(
      "Telegram's browser can't use Face ID or fingerprint. Tap ⋯ → Open in Safari, or copy the link and open it in Safari.",
    );
    expect(openElsewhereMessage(detectBrowser(UA.iosTelegramBare))).toMatch(/^This app's browser can't use Face ID/);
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

  it("keeps the query (e.g. ?debug=1) and drops any #hash", () => {
    const url = chromeIntentUrl("https://lifafa-orcin.vercel.app/l/12?debug=1#x");
    expect(url.startsWith("intent://lifafa-orcin.vercel.app/l/12?debug=1#Intent;")).toBe(true);
    expect(url).toContain(encodeURIComponent("https://lifafa-orcin.vercel.app/l/12?debug=1"));
    expect(url).not.toContain("#x");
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
    });
    expect(line).toBe(
      "Detected: ios in-app · PublicKeyCredential: yes · Platform authenticator: yes · " +
        `Last passkey error: NotAllowedError · User agent: ${UA.iosTelegramBare}`,
    );
    expect(debugLine({ ua: "x", info: detectBrowser("x"), publicKeyCredential: false })).toContain(
      "Detected: other browser · PublicKeyCredential: no · Platform authenticator: unknown · Last passkey error: none",
    );
  });
});
