import type { Comparability, Currency, FxApproval, PriceBasis, RfqLine } from "../domain/types";

export interface NormaliseResult {
  inrPerUnit: number | null;
  blocked: string | null; // reason the value cannot be normalised
  caveats: string[];
  formula: string;
}

const fmt = (n: number, d = 2) => n.toLocaleString("en-IN", { minimumFractionDigits: d, maximumFractionDigits: d });

/** Deterministic: INR per RFQ unit. Never called with model-computed numbers. */
export function normalisePrice(
  price: number,
  currency: Currency | null,
  basis: PriceBasis | null,
  line: RfqLine,
  fx: FxApproval[],
  weightOverride?: number,
): NormaliseResult {
  const caveats: string[] = [];
  if (!basis || !basis.per || basis.per <= 0) return { inrPerUnit: null, blocked: "Price basis (per how many / which unit) not stated", caveats, formula: "" };
  if (!currency) return { inrPerUnit: null, blocked: "Currency not stated", caveats, formula: "" };

  let perUnit = price / basis.per;
  const steps = [`${currency} ${fmt(price, price < 10 ? 3 : 2)} per ${basis.per === 1 ? "" : basis.per + " "}${basis.unit}${basis.unit === "bundle" && basis.bundleSize ? ` of ${basis.bundleSize}` : ""}`];
  if (basis.per !== 1) steps.push(`÷ ${basis.per}`);

  if (basis.unit === "kg") {
    const w = weightOverride ?? line.weightKgPerUnit;
    if (!w || w <= 0) return { inrPerUnit: null, blocked: "Per-kg price but no spec weight on file", caveats, formula: steps.join(" ") };
    perUnit = perUnit * w;
    steps.push(`× ${w} kg/${line.uom} (${weightOverride ? "buyer-set" : "RFQ spec"} weight)`);
    caveats.push(`Converted from per-kg using ${weightOverride ? "buyer-set" : "RFQ spec"} weight ${w} kg; supplier to confirm actual box weight`);
  } else if (basis.unit === "bundle") {
    if (!basis.bundleSize || basis.bundleSize <= 0) return { inrPerUnit: null, blocked: "Priced per bundle but bundle size not stated", caveats, formula: steps.join(" ") };
    perUnit = perUnit / basis.bundleSize;
    steps.push(`÷ ${basis.bundleSize} per bundle`);
  } else if (basis.unit !== line.uom && !(basis.unit === "pcs" && line.uom !== "pcs")) {
    // A different unit that code cannot convert (sheets for rolls, rolls for sets) must not win a line on a guess.
    return { inrPerUnit: null, blocked: `Quoted per ${basis.unit}, but the RFQ unit is ${line.uom}; ask the supplier to restate the price per ${line.uom}`, caveats, formula: steps.join(" ") };
  }

  if (currency === "USD") {
    const rate = latestFx(fx, "USD");
    if (!rate) return { inrPerUnit: null, blocked: "Quoted in USD; no buyer-approved FX rate", caveats, formula: steps.join(" ") + ` = USD ${fmt(perUnit, 3)}/${line.uom}` };
    perUnit = perUnit * rate.inrPerUnit;
    steps.push(`× ₹${rate.inrPerUnit}/USD (approved by ${rate.approvedBy}, ${rate.at.slice(0, 10)})`);
    caveats.push(`Converted from USD at approved rate ₹${rate.inrPerUnit} (${rate.source})`);
  }
  const rounded = Math.round(perUnit * 10000) / 10000;
  return { inrPerUnit: rounded, blocked: null, caveats, formula: `${steps.join(" ")} = ₹${fmt(rounded)}/${line.uom}` };
}

export function latestFx(fx: FxApproval[], currency: Currency): FxApproval | null {
  const list = fx.filter((f) => f.currency === currency);
  return list.length ? list[list.length - 1] : null;
}

export const worst = (a: Comparability, b: Comparability): Comparability =>
  a === "BLOCKED" || b === "BLOCKED" ? "BLOCKED" : a === "PARTIALLY_COMPARABLE" || b === "PARTIALLY_COMPARABLE" ? "PARTIALLY_COMPARABLE" : "COMPARABLE";
