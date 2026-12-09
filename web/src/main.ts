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
