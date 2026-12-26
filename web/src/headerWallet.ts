// "Connect wallet" in the page header. It only presses the wallet card's own button, so there is one
// way to connect. When connected it shows the short address and leads to the card.
import { shortAddress } from "./format";

let card: HTMLElement | undefined;

/** Called by the wallet card each time it draws itself. */
export function wireHeaderWallet(box: HTMLElement, address?: string): void {
  const link = document.querySelector<HTMLAnchorElement>("#header-wallet");
  if (!link) return;
  if (!card) {
    link.addEventListener("click", (e) => {
      e.preventDefault();
      const option = card?.closest<HTMLElement>("#wallet-option"); // folded away on the claim page
      if (option) option.hidden = false;
      card?.scrollIntoView({ block: "center" });
      card?.querySelector<HTMLButtonElement>('[data-f="connect"]')?.click();
    });
  }
  card = box;
  link.dataset.ready = "";
  link.textContent = address ? shortAddress(address) : "Connect wallet";
  link.title = address ?? "";
}
