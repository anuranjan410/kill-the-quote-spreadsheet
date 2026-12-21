import { runScenario } from "@/lib/award/scenarios";
import { buildWorkbook } from "@/lib/export/xlsx";
import { getView } from "@/lib/workspace/view";
import { ParamsSchema } from "../award/route";

/** GET /api/export?params=<json scenario params> → .xlsx with award (if params), comparison and exceptions. */
export async function GET(req: Request) {
  const { state, computed } = await getView();
  const raw = new URL(req.url).searchParams.get("params");
  let scenario = null;
  if (raw) {
    const p = ParamsSchema.safeParse(JSON.parse(raw));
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
