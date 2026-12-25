import "@fontsource/rozha-one/400.css"; // headings, amounts, greetings (served from our own site)
import "@fontsource/mukta/400.css"; // everything else, also in Hindi
import "@fontsource/mukta/600.css";
import "@fontsource/mukta/700.css";
import { startAnalytics } from "./analytics";
import { loadFailed } from "./loading";
import { renderClaimShell } from "./pages/claimShell";
import { renderHome } from "./pages/home";
import { renderNotFound } from "./pages/notFound";
import { loadPendingCreate } from "./pendingCreate";
import { parseRoute } from "./router";

// Each page is drawn at once from this small file; the wallet and network code loads right after.
const root = document.getElementById("app")!;
const route = parseRoute(window.location.pathname);
document.body.dataset.page = route.page;
document.documentElement.dataset.build = __BUILD_COMMIT__; // which version is live (docs/RELEASE-CHECKLIST.md)

const failed = (box: string) => (err: unknown) => {
  console.error(err);
  loadFailed(root.querySelector<HTMLElement>(box)!);
};
/**
 * The create form needs the big wallet and Stellar libraries. On a laptop: load them right away. On a phone:
 * at the first touch, scroll or key (or after 6 seconds), so the page opens fast.
 */
function whenNeeded(load: () => void): void {
  const now = matchMedia("(min-width: 1024px)").matches || location.hash === "#send" || loadPendingCreate();
  if (now) return load();
  const signs = ["pointerdown", "touchstart", "scroll", "keydown", "focusin"] as const;
  const start = () => {
    clearTimeout(timer);
    signs.forEach((s) => removeEventListener(s, start, true));
    load();
  };
  const timer = setTimeout(start, 6000);
  signs.forEach((s) => addEventListener(s, start, { capture: true, passive: true }));
}

/** Links like /#safety: stay on that section while the page above it fills in, until the person moves. */
function holdSection(section: Element | null): void {
  if (!section) return;
  const hold = new ResizeObserver(() => section.scrollIntoView({ behavior: "instant" }));
  hold.observe(root); // also runs once straight away
  const stop = () => hold.disconnect();
  for (const s of ["wheel", "touchstart", "pointerdown", "keydown"]) addEventListener(s, stop, { once: true, passive: true });
  setTimeout(stop, 5000);
}

switch (route.page) {
  case "create": {
    renderHome(root);
    if (/^#[a-z]+$/.test(location.hash)) holdSection(document.querySelector(location.hash));
    whenNeeded(() => void import("./pages/create").then((m) => m.renderCreate(root)).catch(failed("#send-body")));
    break;
  }
  case "claim":
    renderClaimShell(root, route.lifafaId);
    void import("./pages/claim").then((m) => m.renderClaim(root, route.lifafaId)).catch(failed("#lifafa-card"));
    break;
  default:
    renderNotFound(root);
}

startAnalytics();
