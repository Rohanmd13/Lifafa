import { envelope } from "../scenes";

export function renderNotFound(root: HTMLElement): void {
  root.innerHTML = `
    <div class="wrap"><section class="problem">
      ${envelope().replace(/<path d="M96 88[^>]*>/, "")}
      <h1 class="problem-title">Page not found</h1>
      <p>Check that you have the whole link, or ask the sender to share it again.</p>
      <p><a class="btn" href="/">Go to Lifafa</a></p>
    </section></div>
  `;
}
