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