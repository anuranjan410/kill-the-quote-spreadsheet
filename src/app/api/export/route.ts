import { connection } from "next/server";
import { runScenario } from "@/lib/award/scenarios";
import { buildWorkbook } from "@/lib/export/xlsx";
import { getView } from "@/lib/workspace/view";
import { ParamsSchema } from "@/lib/award/params";

/** GET /api/export?params=<json scenario params> → .xlsx with award (if params), comparison and exceptions. */
export async function GET(req: Request) {
  // Read at request time only: a build must never open the database.
  await connection();
  const { state, computed } = await getView();
  const raw = new URL(req.url).searchParams.get("params");
  let scenario = null;
  if (raw) {
    let input: unknown;
    try { input = JSON.parse(raw); } catch { return new Response("Bad params: not JSON", { status: 400 }); }
    const p = ParamsSchema.safeParse(input);
    if (!p.success) return new Response("Bad params", { status: 400 });
    scenario = runScenario(computed, state.rfq, p.data);
  }
  const buf = await buildWorkbook(state.rfq, computed, scenario);
  return new Response(new Uint8Array(buf), {
    headers: {
      "content-type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "content-disposition": `attachment; filename="${state.rfq.id}_${scenario ? "award" : "comparison"}_${computed.inputHash}.xlsx"`,
    },
  });
}
