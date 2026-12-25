// The home page around the create form, as in design/lifafa-modern-design.html. Text and shapes only, no
// wallet code, so it appears fast. The form itself (create.ts) loads right after and fills #send-body.
// The names and messages in the hero picture are made up: decoration only, never data about real people.
import { skeleton } from "../loading";
import { fingerprint } from "../scenes";
import { shareBar } from "../shareBar";

export const REPO_URL = "https://github.com/Rohanmd13/Lifafa";
// Written out, not read from config.ts, which would pull the Stellar library into the first download.
// home.test.ts checks that it is the contract the app uses.
export const CONTRACT_URL = "https://stellar.expert/explorer/testnet/contract/CC36252ASJETXEMRK5KDPCIVRG7T3FGIVHSNBNMC7J77HFMWFJTHYCFV";

// The Diwali cover redrawn for a small wide picture (the full one would be cut off).
const smallDiwali = `<svg viewBox="0 0 240 140"><rect width="240" height="140" fill="#2B1B6B"/><circle cx="120" cy="66" r="54" fill="#43309A"/><circle cx="120" cy="66" r="34" fill="#FF7A2F"/><path d="M120 34 C136 54 138 66 120 84 C102 66 104 54 120 34 Z" fill="#FFD15C"/><path d="M62 88 H178 C174 118 150 128 120 128 C90 128 66 118 62 88 Z" fill="#FFB21A"/></svg>`;
const hero = `
  <div class="hero-art" role="img" aria-label="Example picture: a lifafa shared in a group chat, with 3 of 5 shares claimed">
    <svg class="hero-folds" viewBox="0 0 640 640" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><path d="M0 0 H640 L320 330 Z" fill="#912A38"/><path d="M0 640 L320 330 L640 640 Z" fill="#6A1924"/></svg>
    <div class="phone" aria-hidden="true">
      <div class="chat-top"><span class="face face-group">CG</span><p><b>Cousins group</b>Asha, Dev, Meera, you</p></div>
      <div class="chat">
        <div class="chat-card">${smallDiwali}<p><b>Happy Diwali from Nani</b>1 USDC each, first 5 people</p></div>
        <p class="msg"><span class="face face-mint">A</span>Got mine, thank you!</p>
        <p class="msg"><span class="face face-blue">D</span>That took two taps</p>
        <p class="msg msg-me">Claiming mine now</p>
      </div>
    </div>
    <div class="counter" aria-hidden="true"><b>3 of 5 claimed</b>${shareBar(3, 5)}</div>
  </div>`;

export function renderHome(root: HTMLElement): void {
  root.innerHTML = `
    <div class="wrap">
    <section class="unfinished" hidden id="unfinished-wrap"><div class="card" id="unfinished" hidden></div></section>
    <section class="hero">
      <div class="hero-text">
        <h1>One link.<br />A share for everyone.</h1>
        <p class="lead">Drop money in the group chat. The first people to claim each get an equal share, with just a fingerprint.</p>
        <p class="hero-buttons"><a class="btn" href="#send">Send a lifafa</a><a class="btn btn-secondary" href="#how">See how it works</a></p>
      </div>
      ${hero}
    </section>

    <section class="section" id="how">
      <h2>Three steps. Friends need no wallet app.</h2>
      <ol class="steps">
        <li class="step step-fill">
          <div class="tile"><span class="tile-amount">5 USDC</span><div class="ones">${"<span>1</span>".repeat(5)}</div></div>
          <div><h3>Fill it</h3><p>Pick an amount and how many people. A smart contract holds the money, not us.</p></div>
        </li>
        <li class="step step-share">
          <div class="tile" aria-hidden="true"><span class="tile-link">lifafa/l/12/diwali</span><span class="tile-button">Share to group</span></div>
          <div><h3>Share it</h3><p>One link in WhatsApp or Telegram. No UPI IDs or addresses to collect.</p></div>
        </li>
        <li class="step step-claim">
          ${fingerprint()}
          <div><h3>They tap and claim</h3><p>Fingerprint or Face ID makes a wallet on the spot. After it closes, you can take back anything unclaimed.</p></div>
        </li>
      </ol>
    </section>

    <section class="send" id="send"><div id="send-body"><h2>Make your lifafa</h2></div></section>

    <section class="pair-tiles" id="safety">
      <div class="big-tile tile-ink">
        <h2>We can’t touch your money</h2>
        <ul>
          <li>Only the contract’s rules can move it.</li>
          <li>We never hold your keys.</li>
          <li>We never ask for a secret key or recovery phrase.</li>
        </ul>
      </div>
      <div class="big-tile tile-mint" id="about">
        <h2>Built on Stellar</h2>
        <p>Fees are low enough for a ₹50 gift, and claim fees are sponsored. Built by Rohan M D with support from the Stellar India Instawards program.</p>
        <p class="about-links"><a href="${CONTRACT_URL}" target="_blank" rel="noopener">View contract</a><a href="${REPO_URL}" target="_blank" rel="noopener">GitHub</a><span>X (coming soon)</span></p>
      </div>
    </section>
    </div>
  `;
  root.querySelector("#send-body")!.append(skeleton("Loading the form…", 5));
}
