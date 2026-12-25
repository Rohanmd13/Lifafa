import "@fontsource/rozha-one/400.css"; // headings, amounts, greetings (served from our own site)
import "@fontsource/mukta/400.css"; // everything else, also in Hindi
import "@fontsource/mukta/600.css";
import "@fontsource/mukta/700.css";
import { startAnalytics } from "./analytics";
import { parseRoute } from "./router";
import { renderCreate } from "./pages/create";
import { renderClaim } from "./pages/claim";
import { renderNotFound } from "./pages/notFound";

const root = document.getElementById("app")!;
const route = parseRoute(window.location.pathname);

switch (route.page) {
  case "create":
    renderCreate(root);
    break;
  case "claim":
    renderClaim(root, route.lifafaId);
    break;
  default:
    renderNotFound(root);
}

startAnalytics();
