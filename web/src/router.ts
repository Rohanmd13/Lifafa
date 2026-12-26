// Very small path router: one index.html, the URL path decides the page.
//   /         -> create page
//   /dashboard       -> my lifafas (#overview, #send, #sent, #received)
//   /l/<id>          -> claim page for lifafa <id> (id is a whole number)
//   /l/<id>/<cover>  -> the same, with a festival cover (covers.ts; an unknown one shows Classic)
//   anything else -> not found

import { DEFAULT_COVER, type CoverId } from "./covers";
import { greetingHash } from "./greeting";

export type Route =
  | { page: "create" }
  | { page: "dashboard" }
  | { page: "claim"; lifafaId: bigint }
  | { page: "notFound" };

export function parseRoute(pathname: string): Route {
  // Ignore one trailing slash, so "/l/5/" works like "/l/5".
  const path = pathname.length > 1 ? pathname.replace(/\/$/, "") : pathname;

  if (path === "/" || path === "/index.html") {
    return { page: "create" };
  }

  if (path === "/dashboard") return { page: "dashboard" };

  const match = /^\/l\/(\d{1,20})(?:\/[A-Za-z0-9-]{1,30})?$/.exec(path);
  if (match) {
    const id = BigInt(match[1]);
    // Lifafa ids are u64 in the contract.
    if (id <= 18446744073709551615n) {
      return { page: "claim", lifafaId: id };
    }
  }

  return { page: "notFound" };
}

export function claimPath(lifafaId: bigint | number): string {
  return `/l/${lifafaId}`;
}

/**
 * The full link to share: the address of the site this page is running on + /l/<id>.
 * On Vercel that is the live site (e.g. https://lifafa.vercel.app/l/7); on your computer, the dev server.
 * Never hard-code a domain here. The festival cover goes in the path (/l/7/diwali;
 * Classic needs none) and the greeting after "#", which browsers never send to a server (greeting.ts).
 */
export function shareLink(
  lifafaId: bigint | number,
  origin: string = window.location.origin,
  cover: CoverId = DEFAULT_COVER,
  greeting = "",
): string {
  const coverPart = cover === DEFAULT_COVER ? "" : `/${cover}`;
  return `${origin.replace(/\/$/, "")}${claimPath(lifafaId)}${coverPart}${greetingHash(greeting)}`;
}
