import { describe, expect, it } from "vitest";
import { draftProblems, type RfqDraft } from "../../src/lib/copilot/validate";

const ok = (): RfqDraft => ({
  title: "Corrugated packaging Q1",
  summary: "s",
  lines: [{ id: "L01", description: "5-ply master carton", spec: "180 GSM", uom: "pcs", qty: 12000 }],
  questions: [{ id: "Q1", text: "Are you ISO 9001 certified?", mandatory: true, rule: "Yes with valid certificate" }],
  terms: ["60-day payment"],
  suppliers: ["zenith"],
  timeline: { issue: "2026-12-22", clarificationsBy: "2026-12-29", closes: "2027-01-05" },
  openQuestionsForBuyer: [],
  coverEmail: { subject: "RFQ: corrugated packaging", body: "Dear supplier, please quote for the lines attached by the closing date." },
});
const TODAY = "2026-12-21";

describe("draftProblems: placeholders and stale dates", () => {
  it("blocks release while any [TO BE CONFIRMED...] placeholder is left", () => {
    const d = ok();
    d.lines[0].spec = "[TO BE CONFIRMED: internal dimensions]";
    d.terms = ["Quote valid for at least [TO BE CONFIRMED] days"];
    const p = draftProblems(d, TODAY, true);
    expect(p.join(" ")).toMatch(/L01.*placeholder/i);
    expect(p.join(" ")).toMatch(/terms.*placeholder/i);
  });
  it("blocks release when the email gives a different due date than the closing date", () => {
    const d = ok();
    d.coverEmail.subject = "RFQ: cartons. Quotes due 29-Dec-2026";
    d.timeline.closes = "2026-12-30";
    d.timeline.clarificationsBy = "2026-12-26";
    expect(draftProblems(d, TODAY, true).join(" ")).toMatch(/29-Dec-2026.*closing date/);
  });
});

describe("draftProblems", () => {
  it("passes a complete draft", () => {
    expect(draftProblems(ok(), TODAY, false)).toEqual([]);
  });
  it("needs a title, at least one line and one supplier", () => {
    const d = { ...ok(), title: " ", lines: [], suppliers: [] };
    const p = draftProblems(d, TODAY, false).join(" | ");
    expect(p).toMatch(/title/i);
    expect(p).toMatch(/at least one line/i);
    expect(p).toMatch(/supplier/i);
  });
  it("refuses an implausibly large quantity and a quantity that could not be read", () => {
    const big = ok();
    big.lines[0].qty = 999_999_999;
    expect(draftProblems(big, TODAY, false).join(" | ")).toMatch(/too large/i);
    const nan = ok();
    nan.lines[0].qty = Number.NaN;
    expect(draftProblems(nan, TODAY, false).join(" | ")).toMatch(/quantity/i);
  });
  it("checks every line: description, unit and a whole positive quantity", () => {
    const d = { ...ok(), lines: [{ id: "L01", description: "", spec: "", uom: "", qty: 0 }, { id: "L02", description: "x", spec: "", uom: "pcs", qty: 2.5 }] };
    const p = draftProblems(d, TODAY, false).join(" | ");
    expect(p).toMatch(/L01.*description/i);
    expect(p).toMatch(/L01.*unit/i);
    expect(p).toMatch(/L01.*quantity/i);
    expect(p).toMatch(/L02.*whole number/i);
  });
  it("flags duplicate line ids", () => {
    const l = ok().lines[0];
    expect(draftProblems({ ...ok(), lines: [l, { ...l }] }, TODAY, false).join(" ")).toMatch(/L01.*more than once/i);
  });
  it("requires a pass rule on mandatory questions", () => {
    const d = { ...ok(), questions: [{ id: "Q1", text: "Certified?", mandatory: true, rule: "" }] };
    expect(draftProblems(d, TODAY, false).join(" ")).toMatch(/Q1.*pass rule/i);
  });
  it("checks the timeline is in order and in the future", () => {
    const back = { ...ok(), timeline: { issue: "2026-12-22", clarificationsBy: "2027-01-10", closes: "2027-01-05" } };
    expect(draftProblems(back, TODAY, false).join(" ")).toMatch(/clarification.*before.*clos/i);
    const past = { ...ok(), timeline: { issue: "2026-12-01", clarificationsBy: "2026-12-05", closes: "2026-12-10" } };
    expect(draftProblems(past, TODAY, false).join(" ")).toMatch(/closing date.*future/i);
    const bad = { ...ok(), timeline: { issue: "soon", clarificationsBy: "2026-12-29", closes: "2027-01-05" } };
    expect(draftProblems(bad, TODAY, false).join(" ")).toMatch(/issue date/i);
  });
  it("needs a real invitation email", () => {
    const d = { ...ok(), coverEmail: { subject: "", body: "hi" } };
    const p = draftProblems(d, TODAY, false).join(" | ");
    expect(p).toMatch(/subject/i);
    expect(p).toMatch(/body/i);
  });
  it("blocks release until the buyer confirms the copilot's assumptions", () => {
    const d = { ...ok(), openQuestionsForBuyer: ["Confirm monthly volume"] };
    expect(draftProblems(d, TODAY, false).join(" ")).toMatch(/assumption/i);
    expect(draftProblems(d, TODAY, true)).toEqual([]);
  });
});
