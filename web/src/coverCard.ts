// The front of a lifafa: the festival cover with the greeting on a ribbon across it.
// Used by the claim page, the create page's preview and the "ready to share" card.
import { coverArt } from "./coverArt";
import { coverById, type CoverId } from "./covers";
import { cleanGreeting } from "./greeting";

/** Shown under any greeting that came from a link: a link can be edited by anyone. */
export const GREETING_NOTE = "This greeting comes from the link. Lifafa doesn't store or check it.";

export function coverCard(id: CoverId, greeting = "", showNote = false): HTMLElement {
  const own = cleanGreeting(greeting);
  const box = document.createElement("div");
  box.className = "cover-card";
  box.innerHTML = `<div class="cover">${coverArt(id)}</div><p class="cover-greeting" dir="auto"></p>`; // our own drawing only
  box.querySelector(".cover-greeting")!.textContent = own || coverById(id).greeting; // plain text, never HTML
  if (own && showNote) {
    const note = document.createElement("p");
    note.className = "greeting-note";
    note.textContent = GREETING_NOTE;
    box.append(note);
  }
  return box;
}
