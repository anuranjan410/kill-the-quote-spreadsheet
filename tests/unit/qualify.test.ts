import { describe, expect, it } from "vitest";
import { answerPolarity, leadTimeDays, statedDays } from "../../src/lib/compute/qualify";

describe("answerPolarity", () => {
  it("treats a yes with a side note containing 'not' as yes", () => {
    expect(answerPolarity("Yes, ISO 9001:2015 certified, Cert MPG/QA/7781 (certificate not attached)")).toBe("yes");
    expect(answerPolarity("Certified; validity not stated")).toBe("yes");
  });
  it("detects real refusals", () => {
    expect(answerPolarity("No")).toBe("no");
    expect(answerPolarity("We are not ISO certified")).toBe("no");
    expect(answerPolarity("We do not accept 60-day terms")).toBe("no");
    expect(answerPolarity("Cannot provide test reports")).toBe("no");
    expect(answerPolarity("Unable to offer 60 days")).toBe("no");
  });
  it("returns unclear when there is no signal", () => {
    expect(answerPolarity("Payment 60 days (basis date not stated)")).toBe("unclear");
  });
});

describe("statedDays", () => {
  it("reads a day count from the answer", () => {
    expect(statedDays("Payment 60 days (basis date not stated)")).toBe(60);
    expect(statedDays("45 days from invoice")).toBe(45);
    expect(statedDays("Yes")).toBeNull();
  });
});

describe("leadTimeDays", () => {
  it("converts weeks and months to days", () => {
    expect(leadTimeDays("6 weeks")).toBe(42);
    expect(leadTimeDays("2 wks from PO")).toBe(14);
    expect(leadTimeDays("1 month")).toBe(30);
  });
  it("takes the slow end of a range", () => {
    expect(leadTimeDays("30-45 days")).toBe(45);
    expect(leadTimeDays("10 to 12 days from PO")).toBe(12);
    expect(leadTimeDays("2–3 weeks")).toBe(21);
  });
  it("reads plain day counts", () => {
    expect(leadTimeDays("14 days from PO")).toBe(14);
    expect(leadTimeDays("Within 18 working days")).toBe(18);
  });
  it("returns null when there is no number or no unit to trust", () => {
    expect(leadTimeDays("Ex-stock")).toBeNull();
    expect(leadTimeDays("15")).toBeNull();
    expect(leadTimeDays(undefined)).toBeNull();
  });
});
import { holderMatchesSupplier } from "../../src/lib/compute/qualify";

describe("holderMatchesSupplier: a certificate must belong to the supplier", () => {
  it("accepts the supplier's own name, ignoring case, punctuation and company suffixes", () => {
    expect(holderMatchesSupplier("Northstar Packaging Industries", "Northstar Packaging Industries")).toBe(true);
    expect(holderMatchesSupplier("PRIMECORR CONTAINERS PRIVATE LIMITED", "PrimeCorr Containers Pvt Ltd")).toBe(true);
    expect(holderMatchesSupplier("M/s EcoBoard Solutions LLP", "EcoBoard Solutions LLP")).toBe(true);
    expect(holderMatchesSupplier("Zenith Corrugators", "Zenith Corrugators")).toBe(true);
  });
  it("accepts a holder that adds a site or trading detail to the same name", () => {
    expect(holderMatchesSupplier("Northstar Packaging Industries, Bhosari MIDC, Pune", "Northstar Packaging Industries")).toBe(true);
  });
  it("rejects another company's certificate", () => {
    expect(holderMatchesSupplier("Apex Cartons Pvt Ltd", "Zenith Corrugators")).toBe(false);
    expect(holderMatchesSupplier("Northstar Plastics Industries", "Northstar Packaging Industries")).toBe(false);
  });
  it("does not guess when the holder is not stated", () => {
    expect(holderMatchesSupplier(null, "Zenith Corrugators")).toBe(true);
    expect(holderMatchesSupplier("", "Zenith Corrugators")).toBe(true);
  });
});

import { normalisePrice } from "../../src/lib/compute/normalise";
import type { RfqLine } from "../../src/lib/domain/types";

describe("normalisePrice: a unit that does not match the RFQ unit", () => {
  const roll = { id: "L20", uom: "rolls", weightKgPerUnit: 6.5 } as unknown as RfqLine;
  const sets = { id: "L15", uom: "sets", weightKgPerUnit: 0.15 } as unknown as RfqLine;
  it("holds the price when it is quoted per a unit that cannot be converted", () => {
    const r = normalisePrice(40, "INR", { per: 1, unit: "sheets" }, roll, []);
    expect(r.inrPerUnit).toBeNull();
    expect(r.blocked).toMatch(/sheets.*rolls/i);
  });
  it("still converts a matching unit, a per-kg price and a per-bundle price", () => {
    expect(normalisePrice(40, "INR", { per: 1, unit: "rolls" }, roll, []).inrPerUnit).toBe(40);
    expect(normalisePrice(10, "INR", { per: 1, unit: "kg" }, roll, []).inrPerUnit).toBe(65);
    expect(normalisePrice(100, "INR", { per: 1, unit: "bundle", bundleSize: 10 }, roll, []).inrPerUnit).toBe(10);
  });
  it("keeps accepting a price per piece on a set line, and says so", () => {
    const r = normalisePrice(1.5, "INR", { per: 1, unit: "pcs" }, sets, []);
    expect(r.blocked).toBeNull();
    expect(r.inrPerUnit).toBe(1.5);
  });
});
