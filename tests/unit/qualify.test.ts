import { describe, expect, it } from "vitest";
import { answerPolarity, statedDays } from "../../src/lib/compute/qualify";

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
