// STEP 7A, OPT-IN live test that WRITES to Stellar TESTNET: fee sponsorship through OpenZeppelin
// Stellar Channels (testnet). Real Chrome with Chrome's VIRTUAL AUTHENTICATOR instead of a fingerprint.
// It does ONE passkey wallet creation and ONE claim, both sent through Channels (no temporary fee payer,
// no Friendbot), then checks on chain who paid each fee and how much.
//
// Needs: Google Chrome; an open lifafa with a share left (LIFAFA_ID); and the testnet Channels key in
// web/.env.local as   VITE_CHANNELS_API_KEY=<key>   (that file is git-ignored; never commit the key).
// Run it in PowerShell from the web folder:
//   $env:LIFAFA_LIVE_WRITE = "1"; $env:LIFAFA_ID = "6"; npx vitest run src/channels.testnet.test.ts; Remove-Item Env:LIFAFA_LIVE_WRITE, Env:LIFAFA_ID
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { rpc, TransactionBuilder, FeeBumpTransaction, type xdr } from "lifafa";
import { config } from "./config";
import { getLifafa } from "./lifafa";
import { getUsdcBalance } from "./usdc";

const env = (globalThis as { process?: { env?: Record<string, string | undefined>; cwd(): string } }).process;
const live = env?.env?.LIFAFA_LIVE_WRITE === "1";
const lifafaId = env?.env?.LIFAFA_ID;
const PORT = 5198;
const BASE = `http://localhost:${PORT}`;
const STROOPS_PER_XLM = 10_000_000n;

/** XLM with 7 decimals, from stroops. */
const xlm = (stroops: bigint) => `${stroops / STROOPS_PER_XLM}.${(stroops % STROOPS_PER_XLM).toString().padStart(7, "0")}`;

export interface FeeProof {
  hash: string;
  link: string;
  feeBump: boolean;
  /** The account that paid the fee (fee-bump fee source, else the tx source). */
  feePayer: string;
  /** The inner transaction's source (Channels' channel account). */
  txSource: string;
  totalCharged: bigint;
  resourceCharged?: bigint;
  inclusionCharged?: bigint;
  ledger: number;
  createdAt: number;
}

/** Reads a finished transaction from testnet RPC: who paid the fee, and how much (in stroops). */
export async function feeProof(hash: string): Promise<FeeProof> {
  const server = new rpc.Server(config.rpcUrl);
  const res = await server.pollTransaction(hash, { attempts: 30 });
  if (res.status !== rpc.Api.GetTransactionStatus.SUCCESS) throw new Error(`tx ${hash} is ${res.status}`);
  const tx = TransactionBuilder.fromXDR(res.envelopeXdr.toXDR("base64"), config.networkPassphrase);
  const feeBump = tx instanceof FeeBumpTransaction;
  const inner = feeBump ? tx.innerTransaction : tx;
  const totalCharged = BigInt(res.resultXdr.feeCharged().toString());

  // Actual resource fee charged (Soroban meta v3/v4, ext v1). Inclusion fee = total − resource.
  let resourceCharged: bigint | undefined;
  try {
    const meta = res.resultMetaXdr as xdr.TransactionMeta & { v4?: () => { sorobanMeta(): unknown } };
    const sm = (meta.switch() === 4 ? meta.v4!().sorobanMeta() : meta.v3().sorobanMeta()) as xdr.SorobanTransactionMeta | null;
    const ext = sm?.ext();
    if (ext && ext.switch() === 1) {
      const v1 = ext.v1();
      resourceCharged =
        BigInt(v1.totalNonRefundableResourceFeeCharged().toString()) + BigInt(v1.totalRefundableResourceFeeCharged().toString());
    }
  } catch {
    // older meta: only the total is known
  }
  return {
    hash,
    link: `${config.explorerUrl}/tx/${hash}`,
    feeBump,
    feePayer: feeBump ? (tx as FeeBumpTransaction).feeSource : inner.source,
    txSource: inner.source,
    totalCharged,
    resourceCharged,
    inclusionCharged: resourceCharged === undefined ? undefined : totalCharged - resourceCharged,
    ledger: res.ledger,
    createdAt: res.createdAt,
  };
}

function report(label: string, p: FeeProof): string {
  return [
    `${label}: ${p.hash}`,
    `  ${p.link}`,
    `  ledger ${p.ledger}, ${new Date(p.createdAt * 1000).toISOString()}`,
    `  fee bump: ${p.feeBump}; fee paid by ${p.feePayer}; inner tx source ${p.txSource}`,
    `  fee charged ${xlm(p.totalCharged)} XLM (${p.totalCharged} stroops)` +
      (p.resourceCharged !== undefined
        ? ` = inclusion ${xlm(p.inclusionCharged!)} XLM + resource ${xlm(p.resourceCharged)} XLM`
        : ""),
  ].join("\n");
}

describe.skipIf(!live)("Step 7A: passkey wallet + claim, fees sponsored by OZ Channels (testnet, writes)", () => {
  let server: { close(): Promise<void> } | undefined;
  let browser: import("playwright-core").Browser | undefined;
  let apiKey = "";

  beforeAll(async () => {
    const { createServer, loadEnv } = await import("vite");
    apiKey = loadEnv("development", env!.cwd(), "VITE_").VITE_CHANNELS_API_KEY ?? "";
    const vite = await createServer({ server: { port: PORT, strictPort: true }, logLevel: "error" });
    await vite.listen();
    server = vite;
    const { chromium } = await import("playwright-core");
    browser = await chromium.launch({ channel: "chrome", headless: true });
  }, 60_000);

  afterAll(async () => {
    await browser?.close();
    await server?.close();
  });

  it("creates a wallet and claims one share, both through Channels", async () => {
    if (!apiKey) throw new Error("Put VITE_CHANNELS_API_KEY=<testnet key> in web/.env.local first.");
    if (!lifafaId || !/^\d+$/.test(lifafaId)) throw new Error("Set LIFAFA_ID to an open lifafa, e.g. 6.");
    const before = await getLifafa(BigInt(lifafaId));

    const page = await browser!.newPage();
    page.on("console", (m) => {
      if (m.type() === "warning" || m.type() === "error") console.log(`[page] ${m.text()}`);
    });
    const cdp = await page.context().newCDPSession(page);
    await cdp.send("WebAuthn.enable");
    await cdp.send("WebAuthn.addVirtualAuthenticator", {
      options: {
        protocol: "ctap2",
        transport: "internal",
        hasResidentKey: true,
        hasUserVerification: true,
        isUserVerified: true,
        automaticPresenceSimulation: true,
      },
    });
    await page.goto(`${BASE}/`);

    // In the page (plain text, run as written; Vite serves /src). The key stays in this page's memory.
    const out = (await page.evaluate(`(async () => {
      const { makePasskeyKit } = await import("/src/passkeyWallet.ts");
      const { installTempRelayer } = await import("/src/tempRelayer.ts");
      const { createChannelsRelayer } = await import("/src/channelsRelayer.ts");
      const { createPasskeyClaimer } = await import("/src/passkeyClaim.ts");
      const { prepareClaimCall, claimedAmount } = await import("/src/lifafa.ts");
      const relayer = createChannelsRelayer({ apiKey: ${JSON.stringify(apiKey)} });
      const kit = makePasskeyKit();
      installTempRelayer(kit, relayer); // replaces the temporary fee payer with Channels, for this kit only
      const created = await kit.createWallet("Lifafa", "Lifafa 7A test", { autoSubmit: true });
      const result = { contractId: created.contractId, deploy: created.submitResult ?? null };
      if (!created.submitResult || !created.submitResult.success) return result;
      const claim = createPasskeyClaimer({
        kit: () => kit,
        prepareClaim: prepareClaimCall,
        relayer,
        prefund: async () => undefined, // no temporary fee payer, no Friendbot
        claimedAmount,
        balanceOf: async () => 0n,
      });
      const c = await claim(${lifafaId}n);
      result.claim = c.ok ? { ok: true, txHash: c.txHash, amount: String(c.amount) } : c;
      return result;
    })()`)) as {
      contractId: string;
      deploy: { success: boolean; hash?: string; error?: string } | null;
      claim?: { ok: boolean; txHash?: string; amount?: string; problem?: string; message?: string };
    };
    console.log("page result:", JSON.stringify(out));

    expect(out.deploy?.success, `wallet creation via Channels failed: ${out.deploy?.error}`).toBe(true);
    const deploy = await feeProof(out.deploy!.hash!);
    console.log(report("WALLET CREATION", deploy));

    expect(out.claim?.ok, `claim via Channels failed: ${JSON.stringify(out.claim)}`).toBe(true);
    const claim = await feeProof(out.claim!.txHash!);
    console.log(report("CLAIM", claim));
    console.log(`new wallet ${out.contractId}  ${config.explorerUrl}/contract/${out.contractId}`);

    // Who paid: a Channels account, never the new wallet (it is a C... contract, which can't pay fees anyway).
    for (const p of [deploy, claim]) {
      expect(p.feeBump).toBe(true);
      expect(p.feePayer).toMatch(/^G[A-Z2-7]{55}$/);
      expect(p.feePayer).not.toBe(out.contractId);
    }
    // The share arrived and lifafa 6 counts it.
    expect(await getUsdcBalance(out.contractId)).toBe(10_000_000n);
    const after = await getLifafa(BigInt(lifafaId));
    expect(after.claimed_count).toBe(before.claimed_count + 1);
    console.log(`lifafa ${lifafaId}: claimed ${before.claimed_count} → ${after.claimed_count} of ${after.share_count}`);
  }, 600_000);
});
