// "3 of 5 claimed" as a bar: one piece per share, or a single bar when there are too many to tell apart.
export function shareBar(claimed: number, total: number): string {
  if (total > 12) return `<div class="share-bar" aria-hidden="true"><i style="--part:${Math.round((claimed / total) * 100)}%"></i></div>`;
  return `<div class="share-bar" aria-hidden="true">${Array.from({ length: total }, (_, n) => `<i${n < claimed ? ` class="on" style="--n:${n}"` : ""}></i>`).join("")}</div>`;
}
