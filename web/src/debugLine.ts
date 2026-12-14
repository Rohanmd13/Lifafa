// The ?debug=1 line on the claim page: what this browser reports about passkeys, for a screenshot.
// Shown even when the lifafa is closed, so it can be checked from any claim link.
// Nothing is sent anywhere; it only shows text on the page.
import { debugEnabled, debugLine, detectBrowser } from "./browserCheck";
import { feeDebugText, onFeeNote, sponsorConfigured } from "./feeSponsor";

let line: HTMLElement | undefined;
let lastErrorName: string | undefined;
let lastPromptMs: number | undefined;
let platformAuthenticator: boolean | undefined;
let lastFee: string | undefined;

type Pkc = { isUserVerifyingPlatformAuthenticatorAvailable?: () => Promise<boolean> };
const pkc = (): Pkc | undefined => (globalThis as { PublicKeyCredential?: Pkc }).PublicKeyCredential;

function draw(): void {
  if (!line) return;
  const ua = navigator.userAgent;
  const fee = `Sponsor: ${sponsorConfigured() ? "on" : "off"} · Last fee paid by: ${lastFee ?? "–"}`;
  line.textContent = `Fee: ${fee} · ` + debugLine({
    ua,
    info: detectBrowser(ua),
    publicKeyCredential: typeof pkc() === "function",
    platformAuthenticator,
    lastErrorName,
    lastPromptMs,
    commit: typeof __BUILD_COMMIT__ === "string" ? __BUILD_COMMIT__ : "unknown",
  });
}

/** Adds the line at the end of `parent` when the page was opened with ?debug=1. */
export function mountDebugLine(parent: HTMLElement): void {
  if (!debugEnabled(location.search)) return;
  line = document.createElement("p");
  line.className = "muted small debug-line";
  parent.append(line);
  onFeeNote((n) => {
    lastFee = feeDebugText(n);
    draw();
  });
  draw();
  void pkc()
    ?.isUserVerifyingPlatformAuthenticatorAvailable?.()
    .then((v) => {
      platformAuthenticator = v;
      draw();
    })
    .catch(() => undefined);
}

/** Remember the last passkey error name (e.g. NotAllowedError) and how long the prompt took. */
export function noteDebugError(name: string | undefined, promptMs?: number): void {
  if (!name) return;
  lastErrorName = name;
  lastPromptMs = promptMs;
  draw();
}
