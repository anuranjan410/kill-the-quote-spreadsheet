import { verifyChain } from "@/lib/ledger/hash";
import { getStore } from "@/lib/store";
import { getMeta } from "@/lib/workspace/state";
import { json } from "@/lib/workspace/view";

export async function GET() {
  await getMeta();
  const events = await getStore().listEvents();
  return json({ events, brokenAt: verifyChain(events) });
}
