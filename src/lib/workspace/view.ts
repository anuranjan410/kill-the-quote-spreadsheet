import { compute } from "../compute";
import { getStore } from "../store";
import { getState } from "./state";

export async function getView() {
  const state = await getState();
  const computed = compute(state);
  return { state, computed };
}

export type Role = "buyer" | "approver";
export function actorFrom(req: Request): { actor: string; role: Role } {
  const role = (req.headers.get("x-role") === "approver" ? "approver" : "buyer") as Role;
  const actor = req.headers.get("x-actor") || (role === "approver" ? "Amit (Finance approver)" : "Priya (Category buyer)");
  return { actor: actor.slice(0, 60), role };
}

export async function ledger(e: Parameters<ReturnType<typeof getStore>["appendEvent"]>[0]) {
  return getStore().appendEvent(e);
}

// Best-effort per-instance rate limit for AI endpoints on a public demo link.
const hits = new Map<string, number[]>();
export function rateLimited(req: Request, bucket: string, perMinute: number): boolean {
  const ip = (req.headers.get("x-forwarded-for") ?? "local").split(",")[0].trim();
  const key = `${bucket}:${ip}`;
  const now = Date.now();
  const list = (hits.get(key) ?? []).filter((t) => now - t < 60_000);
  list.push(now);
  hits.set(key, list);
  return list.length > perMinute;
}

export function passcodeOk(req: Request): boolean {
  const need = process.env.DEMO_PASSCODE;
  if (!need) return true;
  return req.headers.get("x-demo-passcode") === need;
}

export const json = (data: unknown, init?: number | ResponseInit) => Response.json(data, typeof init === "number" ? { status: init } : init);
