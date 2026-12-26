// Loading outlines: the page's own elements with grey bars for the words, so the real text and buttons land
// in exactly the same place. No numbers in here: a grey bar can't be mistaken for an amount.
import { shareBar } from "./shareBar";

/** A grey bar as wide as the text it stands for. It sits in the real line of text, so the height is the same. */
export const sk = (em: number): string => `<span class="sk" style="width:${em}em"></span>`;
/** For longer text: invisible words of about the same length, so the lines break the same way. */
const words = (text: string): string => `<span class="sk-text" aria-hidden="true">${text}</span>`;
/** A grey shape with a button's exact size. */
const button = (label: string, kind = "", attrs = ""): string => `<span class="btn sk-button ${kind}" aria-hidden="true"${attrs}>${label}</span>`;
const spoken = (text: string): string => `<span class="sr-only" role="status">${text}</span>`;

export const lifafaOutline = (id: bigint): string => `
  <p class="amount-row"><span class="big-amount">${sk(4)}</span>${sk(5)}</p>
  ${shareBar(0, 5)}
  <p class="status">${sk(8)}</p>
  <p class="muted small">${words("Closes in the evening at that time. The first people to claim each get one equal share.")}</p>
  <p class="muted small">${sk(13)}</p>${spoken(`Reading lifafa #${id} from testnet…`)}`;

/** The two ways in ("make a wallet", "I already have…"), or the wallet that is already open here. */
export function fingerprintOutline(open: boolean, withWalletApp: boolean): string {
  const app = withWalletApp ? button("Use a wallet app", "", ' data-f="walletapp"') : "";
  const wait = spoken("Getting the wallet buttons ready…");
  if (open) {
    return `<p class="done">${sk(15)}</p><p class="small">${sk(14)}</p><div>${withWalletApp ? button("Claim my share", "btn-claim btn-wide") : ""}</div><div class="wallet-buttons">${app}</div>${wait}`;
  }
  return `${button("I'm new: make a wallet", "btn-claim btn-wide")}
    <div class="wallet-buttons">${button("I already have a Lifafa wallet")}${app}</div>
    <p class="muted small center">${words("Your fingerprint, Face ID or Windows Hello is all you need. We never ask for a secret key. Made a wallet before, even in another browser? Choose “I already have a Lifafa wallet”.")}</p>${wait}`;
}

export const walletOutline = (): string => `
  <dl><dt>Wallet</dt><dd>${sk(4)}</dd><dt>Address</dt><dd>${sk(7)}</dd><dt>Test USDC</dt><dd>${sk(5)}</dd></dl>
  <div class="wallet-buttons">${button("Switch wallet")}${button("Disconnect")}</div>${spoken("Checking for a connected wallet…")}`;

/** One line that is being checked, and the button that usually follows. */
export const lineOutline = (text: string): string => `${sk(12)}${spoken(text)}`;
export const actionOutline = (): string => button("Claim", "btn-wide btn-claim");
