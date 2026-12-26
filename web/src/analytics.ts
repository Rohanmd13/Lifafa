// Vercel Web Analytics: how many visits, from which kind of device and country. No cookies.
// Vercel's script would send the whole page address, INCLUDING the greeting after "#" and the lifafa's
// number. So every address is replaced here first: Vercel only ever learns "home", "dashboard", "claim page" or "other".
// Runs only on the hosted site, after the page has loaded, and never delays or breaks anything.
import { inject } from "@vercel/analytics";
import { parseRoute } from "./router";

/** The only address that is ever sent: no lifafa number, cover, options or greeting. */
export function publicAddress(href: string): string {
  const u = new URL(href);
  const page = parseRoute(u.pathname).page;
  return `${u.origin}${page === "create" ? "/" : page === "claim" ? "/l" : page === "dashboard" ? "/dashboard" : "/other"}`;
}

/** Vercel asks this before sending anything. Page views only; null = send nothing. */
export function beforeSend<T extends { type: string; url: string }>(event: T): T | null {
  if (event.type !== "pageview") return null;
  try {
    return { ...event, url: publicAddress(event.url) };
  } catch {
    return null;
  }
}

export function startAnalytics(): void {
  if (!import.meta.env.PROD || !location.hostname.endsWith(".vercel.app")) return;
  const start = () => inject({ mode: "production", debug: false, beforeSend });
  if (document.readyState === "complete") start();
  else window.addEventListener("load", start, { once: true });
}
