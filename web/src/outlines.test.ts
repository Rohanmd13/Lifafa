import { expect, it } from "vitest";
import { actionOutline, fingerprintOutline, lifafaOutline, lineOutline, walletOutline } from "./outlines";

it("outlines never show a number while loading, and tell screen readers what is happening", () => {
  const seen = (html: string) => html.replace(/<span class="sr-only".*?<\/span>/g, "").replace(/<[^>]+>/g, " ");
  const all = [lifafaOutline(12n), fingerprintOutline(true, true), fingerprintOutline(false, true), fingerprintOutline(false, false), walletOutline(), lineOutline("Checking…"), actionOutline()];
  for (const html of all) expect(seen(html)).not.toMatch(/\d/);
  for (const html of all.slice(0, 6)) expect(html).toContain('role="status"');
});

it("outline buttons can't be pressed", () => {
  expect(fingerprintOutline(false, true) + walletOutline() + actionOutline()).not.toMatch(/<button|<a /);
});
