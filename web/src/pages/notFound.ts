import { stepShare } from "../scenes";

export function renderNotFound(root: HTMLElement): void {
  root.innerHTML = `
    <section class="card envelope lone">
      ${stepShare()}
      <h1 class="problem-title">Page not found</h1>
      <p>Check that you have the whole link, or ask the sender to share it again.</p>
      <p><a class="btn" href="/">Go to Lifafa</a></p>
    </section>
  `;
}
