import { after } from "next/server";
import { claimDocument, processDocument } from "@/lib/workspace/process";
import { json, passcodeOk } from "@/lib/workspace/view";

export const maxDuration = 300;

export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  if (!passcodeOk(req)) return json({ error: "Demo passcode required" }, 401);
  const body = (await req.json().catch(() => ({}))) as { force?: boolean; noCache?: boolean };
  const claimed = await claimDocument(id, !!body.force);
  if (!claimed) return json({ ok: true, skipped: true });
  after(() => processDocument(id, { useCache: !body.noCache }));
  return json({ ok: true, queued: true }, 202);
}
