import { createHash } from "node:crypto";
import type { LedgerEvent, LedgerEventInput } from "../store/types";

export const GENESIS = "0".repeat(64);

function canonical(v: unknown): string {
  if (v === null || typeof v !== "object") return JSON.stringify(v ?? null);
  if (Array.isArray(v)) return `[${v.map(canonical).join(",")}]`;
  const o = v as Record<string, unknown>;
  return `{${Object.keys(o)
    .sort()
    .filter((k) => o[k] !== undefined)
    .map((k) => `${JSON.stringify(k)}:${canonical(o[k])}`)
    .join(",")}}`;
}

export function hashEvent(prevHash: string, seq: number, at: string, e: LedgerEventInput): string {
  const payload = canonical({ seq, at, actor: e.actor, role: e.role, type: e.type, subject: e.subject, before: e.before, after: e.after, reason: e.reason });
  return createHash("sha256").update(prevHash + payload).digest("hex");
}

export function buildEvent(prev: LedgerEvent | undefined, e: LedgerEventInput, at = new Date().toISOString()): LedgerEvent {
  const seq = (prev?.seq ?? 0) + 1;
  const prevHash = prev?.hash ?? GENESIS;
  return { ...e, seq, at, prevHash, hash: hashEvent(prevHash, seq, at, e) };
}

/** Returns the seq of the first broken event, or null if the chain is intact. */
export function verifyChain(events: LedgerEvent[]): number | null {
  let prev = GENESIS;
  for (const ev of events) {
    if (ev.prevHash !== prev) return ev.seq;
    if (hashEvent(prev, ev.seq, ev.at, ev) !== ev.hash) return ev.seq;
    prev = ev.hash;
  }
  return null;
}
