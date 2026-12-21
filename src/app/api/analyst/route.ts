import { z } from "zod";
import { runAnalyst } from "@/lib/analyst/agent";
import { getView, json, passcodeOk, rateLimited } from "@/lib/workspace/view";

export const maxDuration = 300;

const Body = z.object({
  question: z.string().trim().min(2).max(2000),
  history: z.array(z.object({ role: z.enum(["user", "assistant"]), text: z.string().max(8000) })).max(20).default([]),
});

export async function POST(req: Request) {
  if (!passcodeOk(req)) return json({ error: "Demo passcode required" }, 401);
  if (rateLimited(req, "analyst", 12)) return json({ error: "Too many questions in a minute. Wait a moment and try again." }, 429);
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return json({ error: "Send { question, history? }" }, 400);
  const { state, computed } = await getView();
  try {
    const r = await runAnalyst(state, computed, parsed.data.history, parsed.data.question);
    return json({ ...r, inputHash: computed.inputHash });
  } catch (e) {
    return json({ error: `Analyst failed: ${(e as Error).message}` }, 502);
  }
}
