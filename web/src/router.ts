// Very small path router: one index.html, the URL path decides the page.
//   /         -> create page
//   /l/<id>   -> claim page for lifafa <id> (id is a whole number)
//   anything else -> not found

export type Route =
  | { page: "create" }
  | { page: "claim"; lifafaId: bigint }
  | { page: "notFound" };

export function parseRoute(pathname: string): Route {
  // Ignore one trailing slash, so "/l/5/" works like "/l/5".
  const path = pathname.length > 1 ? pathname.replace(/\/$/, "") : pathname;

  if (path === "/" || path === "/index.html") {
    return { page: "create" };
  }

  const match = /^\/l\/(\d{1,20})$/.exec(path);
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
