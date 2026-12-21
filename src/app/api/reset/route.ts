import { resetWorkspace } from "@/lib/workspace/state";
import { actorFrom, json, ledger, passcodeOk } from "@/lib/workspace/view";

/** Demo reset: re-seeds the inbox and clears decisions. Extraction cache is kept, so re-processing is fast and free. */
export async function POST(req: Request) {
  if (!passcodeOk(req)) return json({ error: "Demo passcode required" }, 401);
  const { actor, role } = actorFrom(req);
  await resetWorkspace();
  await ledger({ actor, role, type: "workspace_reset", subject: "workspace" });
  return json({ ok: true });
}
