// Festival covers for a lifafa. The sender picks one on the create page; it travels in the share link
// (/l/11/diwali) and the claim page shows it. Only decoration: nothing about it is stored in the contract
// or in a database. An unknown or missing cover shows Classic. The pictures are in coverArt.ts.
// The path (not a "?" option) is what lets chat apps show the right preview picture: see vercel.json.

export const COVERS = [
  { id: "classic", label: "Classic", greeting: "You've got a lifafa!" },
  { id: "shagun", label: "Shagun (wedding)", greeting: "Shagun, with love and blessings" },
  { id: "birthday", label: "Birthday", greeting: "Happy birthday!" },
  { id: "diwali", label: "Diwali", greeting: "Happy Diwali!" },
  { id: "rakhi", label: "Rakhi", greeting: "Happy Raksha Bandhan!" },
  { id: "holi", label: "Holi", greeting: "Happy Holi!" },
  { id: "eid", label: "Eid", greeting: "Eid Mubarak!" },
  { id: "christmas", label: "Christmas", greeting: "Merry Christmas!" },
] as const;

export type Cover = (typeof COVERS)[number];
export type CoverId = Cover["id"];
export const DEFAULT_COVER: CoverId = "classic";

/** The cover with this id; anything unknown or missing is Classic. */
export function coverById(id: string | null | undefined): Cover {
  return COVERS.find((c) => c.id === id) ?? COVERS[0];
}

/** The cover in a page address: /l/11/diwali, or the older /l/11?cover=diwali. */
export function coverFromAddress(address: { pathname: string; search: string }): Cover {
  const inPath = /^\/l\/\d+\/([^/]+)\/?$/.exec(address.pathname)?.[1];
  const name = inPath ?? new URLSearchParams(address.search).get("cover");
  return coverById(name?.trim().toLowerCase());
}
