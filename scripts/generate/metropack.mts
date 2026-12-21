// MetroPack: phone photo of a printed USD rate card (Playwright screenshot of styled HTML).
// 28 lines (L22, L27 missing), 3 lines per bundle of 25, L13 price obscured by a coffee stain.
import { chromium } from "playwright";
import path from "node:path";
import {
  FX_USD_INR, METROPACK_BUNDLE, METROPACK_MISSING, RFQ_LINES, r2, r3, supplierDir, writeOut, type PriceTable,
} from "./common.mjs";
import { MIME, type LineTruth, type SupplierBuild } from "./truth.mjs";

function sizeOf(l: (typeof RFQ_LINES)[number]): string {
  if (l.id === "L20") return "1000 x 50 m";
  if (l.id === "L21") return "1200 x 50 m";
  if (l.id === "L24") return "for 400x300x250";
  return (l.dimsMm ?? "").replace(" footprint", "");
}

export function metropackUsd(t: PriceTable): Record<string, { unitUsd: number; shown: number; per: string; bundle: boolean }> {
  const out: Record<string, { unitUsd: number; shown: number; per: string; bundle: boolean }> = {};
  for (const l of RFQ_LINES) {
    if (METROPACK_MISSING.includes(l.id)) continue;
    const unitUsd = r3(t.metropack[l.id] / FX_USD_INR);
    const bundle = METROPACK_BUNDLE.includes(l.id);
    out[l.id] = { unitUsd, shown: bundle ? r2(unitUsd * 25) : unitUsd, per: bundle ? "bundle of 25" : l.uom === "pcs" ? "pc" : l.uom.replace(/s$/, ""), bundle };
  }
  return out;
}

function html(t: PriceTable): string {
  const usd = metropackUsd(t);
  const rows = RFQ_LINES.filter((l) => !METROPACK_MISSING.includes(l.id))
    .map((l) => {
      const u = usd[l.id];
      const price = u.bundle ? u.shown.toFixed(2) : u.shown.toFixed(3);
      const num = Number(l.id.slice(1));
      const priceCell = l.id === "L13" ? `<td class="num stained"><span class="blurred">${price}</span><div class="stain"></div></td>` : `<td class="num">${price}</td>`;
      return `<tr><td class="c">${num}</td><td>${l.description}</td><td>${sizeOf(l)}</td><td class="c">${l.id === "L20" || l.id === "L21" ? "2 SF" : l.ply}</td>${priceCell}<td>${u.per}</td></tr>`;
    })
    .join("\n");
  return `<!doctype html><html><head><meta charset="utf-8"><style>
  html,body{margin:0;width:1600px;height:1200px;overflow:hidden}
  body{background:
    repeating-linear-gradient(87deg, rgba(0,0,0,.10) 0 3px, rgba(0,0,0,0) 3px 19px),
    repeating-linear-gradient(92deg, rgba(255,220,170,.05) 0 2px, rgba(0,0,0,0) 2px 41px),
    linear-gradient(160deg,#5b3a22 0%,#3f2615 45%,#2b190d 100%);
    font-family:"Courier New",Courier,monospace;}
  .scene{position:absolute;left:0;top:0;width:1600px;height:1200px;display:flex;align-items:center;justify-content:center;filter:blur(0.4px);perspective:1400px}
  .card{width:1080px;padding:38px 46px 30px;background:#f3efe4;
    background-image:radial-gradient(rgba(120,100,60,.06) 1px,transparent 1px),linear-gradient(180deg,#f7f3ea,#ece6d6);
    background-size:3px 3px,100% 100%;
    box-shadow:0 30px 60px rgba(0,0,0,.55),0 4px 10px rgba(0,0,0,.4);
    transform:perspective(1400px) rotateX(16deg) rotateY(-9deg) rotateZ(-3deg) scale(0.84);color:#1d1d1d;position:relative}
  h1{font-family:Arial,Helvetica,sans-serif;font-size:27px;margin:0 0 2px;letter-spacing:.5px;color:#14305a}
  .sub{font-family:Arial,Helvetica,sans-serif;font-size:13px;color:#444;margin-bottom:12px}
  table{width:100%;border-collapse:collapse;font-size:15.5px}
  th{font-family:Arial,Helvetica,sans-serif;text-align:left;border-bottom:2px solid #333;padding:3px 5px;font-size:14px}
  td{border-bottom:1px solid #b9b2a0;padding:2.5px 5px;white-space:nowrap}
  td.c{text-align:center} td.num{text-align:right;font-weight:bold}
  .stained{position:relative}
  .blurred{filter:blur(3.2px);opacity:.75}
  .stain{position:absolute;left:-30px;top:-12px;width:150px;height:50px;border-radius:50%;
    background:radial-gradient(ellipse at 45% 50%,rgba(110,62,20,.80) 0%,rgba(125,72,28,.72) 38%,rgba(140,85,35,.55) 55%,rgba(95,52,15,.75) 62%,rgba(140,85,35,.15) 72%,transparent 76%),
      radial-gradient(circle at 80% 30%,rgba(100,58,20,.6) 0 9px,transparent 12px);transform:rotate(-8deg)}
  .foot{font-family:Arial,Helvetica,sans-serif;font-size:12.5px;margin-top:12px;color:#222;line-height:1.45}
  .light{position:absolute;inset:0;pointer-events:none;background:
    radial-gradient(ellipse at 30% 20%,rgba(255,214,150,.30),rgba(255,200,120,0) 55%),
    linear-gradient(120deg,rgba(255,190,110,.10),rgba(0,0,0,.35));}
  .vign{position:absolute;inset:0;pointer-events:none;background:radial-gradient(ellipse at center,rgba(0,0,0,0) 55%,rgba(0,0,0,.55) 100%)}
  </style></head><body><div class="scene"><div class="card">
  <h1>MetroPack Global — Export &amp; Domestic Rate Card — Dec 2026</h1>
  <div class="sub">Plot 88, Phase II, GIDC Vapi 396195, Gujarat · export@metropack.example · +91 260 240 3391 · Ref. for: Kaveri Home Appliances</div>
  <table><thead><tr><th>Your Item #</th><th>Description</th><th>Size (mm)</th><th>Ply</th><th style="text-align:right">Price (USD)</th><th>Per</th></tr></thead>
  <tbody>${rows}</tbody></table>
  <div class="foot">Prices FOB Vapi, freight extra. MOQ 5,000 pcs per item for 7-ply items. Lead time 21 days. Payment 60 days.<br>
  ISO 9001:2015 certified (Cert MPG/QA/7781). BCT test reports available on request. Monthly capacity 80,000 units.</div>
  </div></div><div class="light"></div><div class="vign"></div></body></html>`;
}

export async function buildMetropack(t: PriceTable): Promise<SupplierBuild> {
  const dir = supplierDir("metropack");
  const name = "MetroPack_RateCard_photo.jpg";
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({ viewport: { width: 1600, height: 1200 } });
    await page.setContent(html(t));
    const buf = await page.screenshot({ type: "jpeg", quality: 80 });
    writeOut(path.join(dir, name), buf);
  } finally {
    await browser.close();
  }
  const usd = metropackUsd(t);
  const lines: Record<string, LineTruth | null> = {};
  const final: Record<string, any> = {};
  for (const l of RFQ_LINES) {
    const u = usd[l.id];
    if (!u) {
      lines[l.id] = null;
      final[l.id] = null;
      continue;
    }
    const lt: LineTruth = {
      price: u.shown,
      currency: "USD",
      basis: u.bundle ? { per: 1, unit: "bundle", bundleSize: 25 } : { per: 1, unit: l.uom, bundleSize: null },
      priceSource: "explicit",
      isAlternative: false,
      notes: l.id === "L13" ? "Price cell obscured by coffee stain + blur; value not reliably legible from the image (true value recorded here)." : u.bundle ? `USD per bundle of 25 (= ${u.unitUsd.toFixed(3)} per ${l.uom.replace(/s$/, "")}).` : null,
    };
    lines[l.id] = lt;
    final[l.id] = { ...lt, inrPerRfqUnit: r2(u.unitUsd * FX_USD_INR) };
  }
  const terms = {
    freight: "extra (FOB Vapi)",
    discounts: [],
    paymentTermsDays: 60,
    validityDays: null,
    leadTimeDays: 21,
    gst: null,
    other: ["Prices in USD", "MOQ 5,000 pcs per item for 7-ply items"],
  };
  const answers = {
    Q1: "Yes — ISO 9001:2015 certified (Cert MPG/QA/7781); no certificate attached, validity not stated",
    Q2: "Not stated",
    Q3: "On request (needs review)",
    Q4: "80000",
    Q5: "21",
    Q6: "Yes (Payment 60 days)",
    Q7: "Not stated",
    Q8: "Vapi (implied by address / FOB Vapi)",
  };
  return {
    manifest: [{ supplierId: "metropack", filename: name, mime: MIME.jpg, receivedAt: "2026-12-15T18:27:00+05:30" }],
    truth: {
      supplierId: "metropack",
      name: "MetroPack Global",
      documents: [
        { filename: name, parent: null, kind: "quote", supersedes: null, lines, terms, answers, certificates: [{ type: "ISO 9001:2015", certNumber: "MPG/QA/7781", holder: "MetroPack Global", validFrom: null, validUntil: null, validOnRfqClose: null, source: "claimed in printed footer; no certificate supplied" }] },
      ],
      final,
      finalTerms: terms,
      finalAnswers: answers,
      planted: [
        "Angled phone photo (JPEG) of a printed rate card; must be read by vision.",
        "Prices in USD (3 decimals per unit); convert at an approved FX rate (reference 84.6 INR/USD).",
        "L15, L16, L24 priced per bundle of 25 (USD per bundle, 2 decimals).",
        "L22 and L27 missing.",
        "L13 price illegible (coffee stain + blur) -> should be EXTRACTION_FAILED / needs review, not guessed.",
        "Freight extra (FOB Vapi); BCT reports only 'on request' (Q3 needs review); MOQ 5,000 on 7-ply items.",
      ],
    },
  };
}
