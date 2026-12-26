import "@fontsource-variable/plus-jakarta-sans/wght.css"; // all text (served from our own site)
import { startAnalytics } from "./analytics";
import { loadFailed } from "./loading";
import { renderClaimShell } from "./pages/claimShell";
import { knownWallet } from "./knownWallet";
import { renderDashboardShell } from "./pages/dashboardShell";
import { renderHome } from "./pages/home";
import { renderNotFound } from "./pages/notFound";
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
switch (route.page) {
  case "create":
    if (location.hash === "#send") location.replace("/dashboard#send"); // the form used to be on this page
    renderHome(root);
    if (knownWallet()) document.querySelector("#header-wallet")!.textContent = "My lifafas";
    document.querySelector(/^#[a-z]+$/.test(location.hash) ? location.hash : "#none")?.scrollIntoView();
    break;
  case "dashboard":
    renderDashboardShell(root);
    void import("./pages/dashboard").then((m) => m.renderDashboard(root)).catch(failed("#dash-main"));
    break;
  case "claim":
    renderClaimShell(root, route.lifafaId);
    void import("./pages/claim").then((m) => m.renderClaim(root, route.lifafaId)).catch((err) => {
      root.querySelector<HTMLElement>("#claim-section")!.hidden = true; // its outline would wait forever
      failed("#lifafa-card")(err);
    });
    break;
  default:
    renderNotFound(root);
}

startAnalytics();
