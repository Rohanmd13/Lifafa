// The full panel shown after a claim or a Take back that is confirmed on the network.
import { config } from "./config";
import { confetti, envelope } from "./scenes";

export type Success = {
  kind: "claim" | "takeback";
  title: string;
  /** Plain sentences; empty ones are left out. */
  lines: string[];
  txHash: string;
};

export function successPanel({ kind, title, lines, txHash }: Success): HTMLElement {
  const box = document.createElement("div");
  box.className = `won won-${kind}`;
  box.innerHTML = `
    <div class="won-art">${kind === "claim" ? confetti() : ""}${envelope()}</div>
    <h1 class="won-title" tabindex="-1"></h1>
    <p class="won-text"></p>
    <a class="btn btn-ink btn-wide" href="/">Send your own lifafa</a>
    <a class="won-tx" data-f="tx" target="_blank" rel="noopener">View transaction</a>
  `;
  box.querySelector(".won-title")!.textContent = title;
  box.querySelector(".won-text")!.textContent = lines.filter(Boolean).join(" ");
  const tx = box.querySelector<HTMLAnchorElement>('[data-f="tx"]')!;
  if (txHash) tx.href = `${config.explorerUrl}/tx/${encodeURIComponent(txHash)}`;
  else tx.hidden = true;
  return box;
}
