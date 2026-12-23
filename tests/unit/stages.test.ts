import { describe, expect, it } from "vitest";
import { computeStages, type StageFacts } from "../../src/lib/workspace/stages";

const base: StageFacts = {
  rfqLines: 30,
  docs: { total: 12, read: 0, working: 0, failed: 0 },
  blockedLines: 0,
  blocking: 0,
  review: 0,
  awards: { pending: 0, approved: 0, rejected: 0, stale: 0 },
};
const get = (f: StageFacts, key: string) => computeStages(f).find((s) => s.key === key)!;

describe("workflow stages", () => {
  it("fresh workspace: define done, collect not started, later stages wait for documents", () => {
    expect(get(base, "define").status).toBe("COMPLETED");
    expect(get(base, "collect").status).toBe("NOT_STARTED");
    expect(get(base, "compare").status).toBe("NOT_STARTED");
    expect(get(base, "resolve").status).toBe("NOT_STARTED");
    expect(get(base, "award").status).toBe("NOT_STARTED");
    expect(get(base, "record").status).toBe("NOT_STARTED");
  });
  it("reading in progress is IN_PROGRESS, and a failed document needs attention", () => {
    expect(get({ ...base, docs: { total: 12, read: 5, working: 2, failed: 0 } }, "collect").status).toBe("IN_PROGRESS");
    expect(get({ ...base, docs: { total: 12, read: 11, working: 0, failed: 1 } }, "collect").status).toBe("NEEDS_ATTENTION");
  });
  it("all read: collect completed; blocked lines make compare need attention", () => {
    const f = { ...base, docs: { total: 12, read: 12, working: 0, failed: 0 }, blockedLines: 30 };
    expect(get(f, "collect").status).toBe("COMPLETED");
    expect(get(f, "compare").status).toBe("NEEDS_ATTENTION");
    expect(get(f, "compare").detail).toMatch(/30 supplier prices/);
  });
  it("compare is not completed while some documents are still unread", () => {
    const f = { ...base, docs: { total: 12, read: 5, working: 2, failed: 0 }, blockedLines: 0 };
    expect(get(f, "compare").status).toBe("IN_PROGRESS");
    expect(get({ ...f, docs: { total: 12, read: 12, working: 0, failed: 0 } }, "compare").status).toBe("COMPLETED");
  });
  it("open exceptions need attention and name the next action; zero means completed", () => {
    const read = { ...base, docs: { total: 12, read: 12, working: 0, failed: 0 } };
    const s = get({ ...read, blocking: 31, review: 11 }, "resolve");
    expect(s.status).toBe("NEEDS_ATTENTION");
    expect(s.detail).toMatch(/31 blocking/);
    expect(get(read, "resolve").status).toBe("COMPLETED");
  });
  it("award stage: nothing yet, waiting for finance, stale, approved", () => {
    const read = { ...base, docs: { total: 12, read: 12, working: 0, failed: 0 } };
    expect(get(read, "award").status).toBe("IN_PROGRESS");
    expect(get({ ...read, awards: { ...base.awards, pending: 1 } }, "award").status).toBe("READY_FOR_REVIEW");
    expect(get({ ...read, awards: { ...base.awards, approved: 1, stale: 1 } }, "award").status).toBe("NEEDS_ATTENTION");
    const done = get({ ...read, awards: { ...base.awards, approved: 1 } }, "award");
    expect(done.status).toBe("COMPLETED");
    expect(get({ ...read, awards: { ...base.awards, approved: 1 } }, "record").status).toBe("COMPLETED");
  });
  it("a rejected award needs attention, not completed", () => {
    const read = { ...base, docs: { total: 12, read: 12, working: 0, failed: 0 } };
    expect(get({ ...read, awards: { ...base.awards, rejected: 1 } }, "award").status).toBe("NEEDS_ATTENTION");
  });
  it("every stage has a number, an owner, a next action and a link", () => {
    for (const s of computeStages(base)) {
      expect(s.n).toBeGreaterThan(0);
      expect(s.owner).toMatch(/Buyer|Finance/);
      expect(s.next.length).toBeGreaterThan(3);
      expect(s.href.startsWith("/")).toBe(true);
    }
  });
});
