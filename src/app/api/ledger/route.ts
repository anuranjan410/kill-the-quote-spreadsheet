import { connection } from "next/server";
import { verifyChain } from "@/lib/ledger/hash";
import { getStore } from "@/lib/store";
import { getMeta } from "@/lib/workspace/state";
import { json } from "@/lib/workspace/view";

export async function GET() {
  // Read at request time only: a build must never open the database.
  await connection();
  await getMeta();
  const events = await getStore().listEvents();
  return json({ events, brokenAt: verifyChain(events) });
}
