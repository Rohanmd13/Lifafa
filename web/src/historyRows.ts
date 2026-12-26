// The rows of "Sent" and "Received", and their loading outline (same shape and height, so nothing jumps).
// Everything shown is a number or address read from the contract, or our own words.
import { picture, thumbnail } from "./coverArt";
import { DEFAULT_COVER, type CoverId } from "./covers";
import { formatDay, formatTime, formatUsdc, shortAddress } from "./format";
import { sentStatus, type StoredLifafa } from "./history";
import { shareBar } from "./shareBar";

const thumb = (cover: CoverId) => `<span class="thumb">${thumbnail(cover)}</span>`;
const people = (l: StoredLifafa) => `${l.claimed_count} of ${l.share_count} claimed`;
const title = (id: bigint) => `<p class="row-title">Lifafa #${id} <a class="row-tx" data-tx="${id}" target="_blank" rel="noopener" hidden>Receipt</a></p>`;

export function sentRow(l: StoredLifafa, now: number, cover: CoverId = DEFAULT_COVER): string {
  const { status, action } = sentStatus(l, now);
  const verb = now < Number(l.expires_at) ? "closes" : "closed";
  const button = {
    copy: `<button type="button" class="btn btn-small btn-secondary" data-copy="${l.id}" aria-label="Copy link to lifafa #${l.id}">Copy link</button>`,
    takeback: `<button type="button" class="btn btn-small" data-takeback="${l.id}" aria-label="Take back lifafa #${l.id}">Take back</button>`,
    view: `<a class="btn btn-small btn-secondary" href="/l/${l.id}${cover === DEFAULT_COVER ? "" : `/${cover}`}" aria-label="View lifafa #${l.id}">View</a>`,
  }[action];
  return `<li class="row row-sent lift">
    ${thumb(cover)}
    <div class="row-main">${title(l.id)}<p class="row-meta" title="${verb} ${formatTime(l.expires_at)}">${formatUsdc(l.amount_per_share)} USDC each, ${verb} ${formatDay(l.expires_at, now)}</p></div>
    <div class="row-bar">${shareBar(l.claimed_count, l.share_count)}<span>${people(l)}</span></div>
    <span class="badge${status === "Open" ? " badge-open" : ""}">${status}</span>
    <div class="row-action">${button}</div>
  </li>`;
}

export function receivedRow(l: StoredLifafa, now: number, cover: CoverId = DEFAULT_COVER, claimedAt?: number): string {
  const when = claimedAt === undefined ? "" : `${formatDay(claimedAt, now)}, `;
  return `<li class="row row-received lift">
    ${thumb(cover)}
    <div class="row-main">${title(l.id)}<p class="row-meta">${when}from <span class="nowrap" title="${l.sender}">${shortAddress(l.sender)}</span></p></div>
    <span class="row-amount">+${formatUsdc(l.amount_per_share)} USDC</span>
  </li>`;
}

export const emptyList = (title: string, text: string, canSend: boolean): string => `<div class="empty">
    ${picture("hero", { className: "empty-art", sizes: "220px", lazy: true })}<h3>${title}</h3><p>${text}</p>${canSend ? `<a class="btn" href="#send">Send a lifafa</a>` : ""}
  </div>`;

export const readFailed = `<div class="empty" role="alert"><h3>Couldn't read your lifafas</h3><p>Check your internet and try again. Nothing about your lifafas has changed.</p><button type="button" class="btn" data-do="refresh">Retry</button></div>`;

/** A grey bar as wide as the text it stands for. It sits in the real text line, so the height is the same. */
export const sk = (em: number): string => `<span class="sk" style="width:${em}em"></span>`;

export function skeletonRows(kind: "sent" | "received", count: number): string {
  const row =
    kind === "sent"
      ? `<div class="row-bar">${shareBar(0, 5)}<span>${sk(6)}</span></div><span class="badge">${sk(3.4)}</span><div class="row-action"><span class="sk sk-btn"></span></div>`
      : `<span class="row-amount">${sk(3.5)}</span>`;
  return `<li class="row row-${kind}" aria-hidden="true"><span class="thumb sk-fill"></span><div class="row-main"><p class="row-title">${sk(5)}</p><p class="row-meta">${sk(11)}</p></div>${row}</li>`.repeat(count);
}
