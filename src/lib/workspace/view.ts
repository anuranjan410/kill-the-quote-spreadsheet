import { compute } from "../compute";
import { getStore } from "../store";
import { getMeta, getState } from "./state";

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

/**
 * The role switch is a demo convenience, so on its own anyone could act as finance. When APPROVER_PASSCODE
 * is set, every finance decision must also carry that PIN: the buyer can't approve their own work by flipping
 * the dropdown. (A real product would use sign-in; this is the honest stand-in.)
 */
export async function approverPinRefusal(req: Request, role: Role): Promise<Response | null> {
  const need = process.env.APPROVER_PASSCODE;
  if (role !== "approver") return null;
  if (!need) {
    // A public deployment with no PIN would let anyone act as finance, so production refuses unless the owner opts in.
    if (process.env.NODE_ENV === "production" && process.env.ALLOW_OPEN_APPROVER !== "1")
      return json({ error: "Finance actions are switched off: the server has no APPROVER_PASSCODE set. Set one (or ALLOW_OPEN_APPROVER=1 for a private demo)." }, 403);
    return null;
  }
  const sent = req.headers.get("x-approver-passcode");
  if (sent === need) return null;
  if (sent) {
    // A wrong PIN is evidence for the audit trail (who tried to act as finance, when, on what).
    await ledger({ actor: actorFrom(req).actor, role, type: "approver_pin_failed", subject: new URL(req.url).pathname });
    return json({ error: "Incorrect finance approver PIN. Nothing was saved; the failed attempt is recorded in the ledger.", needApproverPin: true, wrongPin: true }, 401);
  }
  return json({ error: "Finance approver PIN required. Ask the finance approver to enter it.", needApproverPin: true }, 401);
}

export function passcodeOk(req: Request): boolean {
  const need = process.env.DEMO_PASSCODE;
  if (!need) return true;
  return req.headers.get("x-demo-passcode") === need;
}

/**
 * A browser tab sends the workspace it loaded (its seed time) with every write. If the demo was
 * reset since, the write is refused so an old tab can't leak decisions into the fresh workspace.
 */
export async function staleWorkspace(req: Request): Promise<string | null> {
  const sent = req.headers.get("x-workspace");
  if (!sent) return null;
  const meta = await getMeta();
  return sent === meta.seededAt ? null : "The demo was reset after you opened this page, so this change was not saved. Reload the page to continue.";
}

export const json =(data: unknown, init?: number | ResponseInit) => Response.json(data, typeof init === "number" ? { status: init } : init);
