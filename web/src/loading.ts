// Waiting for something the person started. Outlines for the first load are in outlines.ts.
/** While a tap is being worked on: a shimmer across the button. The button's own words don't change here. */
export const setBusy = (button: HTMLElement, busy: boolean): void => void button.toggleAttribute("data-busy", busy);

/** From the tap that asks for a signature until its ending is known: the dashboard won't switch wallets then. */
export const setSigning = (on: boolean): void => void document.body.toggleAttribute("data-signing", on);
export const isSigning = (): boolean => document.body.hasAttribute("data-signing");

/** A part of the page could not be downloaded (bad connection, or a new version went live meanwhile). */
export function loadFailed(box: HTMLElement): void {
  box.innerHTML = `<div class="card"><p>This part of the page couldn't load. Check your internet, then reload.</p><button type="button" class="btn">Reload</button></div>`;
  box.querySelector("button")!.addEventListener("click", () => location.reload());
}
