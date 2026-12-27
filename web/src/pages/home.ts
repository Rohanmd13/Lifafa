// The home page. Text and pictures only, no wallet code, so it appears fast. Sending and "my lifafas" are on
// /dashboard.
import { picture } from "../coverArt";
import { loadPendingCreate } from "../pendingCreate";
import { tiltHero } from "../tilt";

export const REPO_URL = "https://github.com/Rohanmd13/Lifafa";
// Written out, not read from config.ts, which would pull the Stellar library into the first download.
// home.test.ts checks that it is the contract the app uses.
export const CONTRACT_URL = "https://stellar.expert/explorer/testnet/contract/CC36252ASJETXEMRK5KDPCIVRG7T3FGIVHSNBNMC7J77HFMWFJTHYCFV";

const step = (art: "step-fill" | "step-share" | "step-claim", title: string, text: string) =>
  `<li class="step lift">${picture(art, { className: "step-picture", lazy: true })}<h3>${title}</h3><p>${text}</p></li>`;

export function renderHome(root: HTMLElement): void {
  root.innerHTML = `
    <div class="wrap">
    ${loadPendingCreate() ? `<p class="unfinished note">A lifafa you approved here wasn't confirmed yet. <a href="/dashboard#send">Check it now</a></p>` : ""}
    <section class="hero">
      <div class="hero-text">
        <h1>One link.<br />A share for everyone.</h1>
        <p class="lead">Drop money in the group chat. The first people to claim each get an equal share, with just a fingerprint.</p>
        <p class="hero-buttons"><a class="btn" href="/dashboard#send">Send a lifafa</a><a class="btn btn-secondary" href="#how">See how it works</a></p>
      </div>
      <div class="hero-art">${picture("hero", { sizes: "(min-width: 1000px) 45vw, 90vw" })}</div>
    </section>

    <section class="section" id="how">
      <h2>Three steps. Friends need no wallet app.</h2>
      <ol class="steps">
        ${step("step-fill", "Fill it", "Pick an amount and how many people. A smart contract holds the money, not us.")}
        ${step("step-share", "Share it", "One link in WhatsApp or Telegram. No UPI IDs or addresses to collect.")}
        ${step("step-claim", "They tap and claim", "Fingerprint or Face ID makes a wallet on the spot. After it closes, you can take back anything unclaimed.")}
      </ol>
    </section>

    <section class="pair-tiles" id="safety">
      <div class="big-tile">
        <h2>We can’t touch your money</h2>
        <ul>
          <li>Only the contract’s rules can move it.</li>
          <li>We never hold your keys.</li>
          <li>We never ask for a secret key or recovery phrase.</li>
        </ul>
      </div>
      <div class="big-tile" id="about">
        <h2>Built on Stellar</h2>
        <p>Fees are low enough for a ₹50 gift, and claim fees are sponsored. Built by Rohan M D with support from the Stellar India Instawards program.</p>
        <p class="about-links"><a href="${CONTRACT_URL}" target="_blank" rel="noopener">View contract</a><a href="${REPO_URL}" target="_blank" rel="noopener">GitHub</a><a href="https://x.com/Lifafa_app" target="_blank" rel="noopener">X</a></p>
      </div>
    </section>
    </div>
  `;
  tiltHero(root.querySelector<HTMLElement>(".hero")!);
}
