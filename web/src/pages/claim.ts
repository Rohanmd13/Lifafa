// Claim page, opened from a link like /l/<id>. Built after the create page.
export function renderClaim(root: HTMLElement, lifafaId: bigint): void {
  root.innerHTML = `
    <h1>Lifafa #${lifafaId}</h1>
    <p class="muted">Claim page: coming soon.</p>
    <p><a href="/">Create your own lifafa</a></p>
  `;
}
