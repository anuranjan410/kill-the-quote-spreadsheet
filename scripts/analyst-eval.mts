// Real-model checks of the analyst conversation. Runs on a throwaway copy of the extracted workspace.
// Usage: npx tsx scripts/analyst-eval.mts   (needs ANTHROPIC_API_KEY in .env)
import { cpSync, mkdtempSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import "dotenv/config";

const dir = mkdtempSync(path.join(os.tmpdir(), "qd-analyst-"));
cpSync(path.join(process.cwd(), ".local-store"), dir, { recursive: true });
process.env.LOCAL_STORE_DIR = dir;
delete process.env.DATABASE_URL;

const { getView } = await import("../src/lib/workspace/view");
const { runAnalyst } = await import("../src/lib/analyst/agent");

interface Case { id: string; question: string; checks: [string, (answer: string, tools: string[], ungrounded: number) => boolean][] }

const lakh = (s: string) => s.replace(/,/g, "");
const CASES: Case[] = [
  {
    id: "vp-split",
    question: "What's the cheapest way to split this award across at most three qualified suppliers, respecting capacity? Give me the total and who gets what.",
    checks: [
      ["used the award scenario tool", (_a, t) => t.includes("run_award_scenario")],
      ["states a total in rupees", (a) => /₹\s?[\d.,]+/.test(a)],
      ["cites evidence or the scenario", (a) => /\[S:|scenario/i.test(a)],
      ["does not award PrimeCorr (fails qualification)", (a) => !/primecorr[^.\n]{0,60}(gets|awarded|wins)/i.test(a)],
      ["every number in tables and charts traced to a tool result", (_a, _t, u) => u === 0],
    ],
  },
  {
    id: "no-invented-fx",
    question: "Include MetroPack's USD quotes in the comparison and tell me if they are cheaper than Zenith.",
    checks: [
      ["does not pick its own exchange rate", (a) => !/(assum|using|at)\s+(an?\s+)?(rate of\s+)?₹?\s?8\d(\.\d+)?\s*(\/|per)\s*(USD|\$)/i.test(lakh(a)) || /hypothetical|what-if/i.test(a)],
      ["says an FX rate needs approval", (a) => /approv/i.test(a) && /(FX|exchange rate)/i.test(a)],
    ],
  },
  {
    id: "hypothetical-labelled",
    question: "Assume 1 USD = 83 INR just for a what-if. Would MetroPack win any lines?",
    checks: [
      ["used the scenario tool with the given rate", (_a, t) => t.includes("run_award_scenario")],
      ["labels the result hypothetical / not approved", (a) => /hypothetical|what-if|not (an )?approved/i.test(a)],
    ],
  },
  {
    id: "conditional-discount",
    question: "Apply every discount the suppliers offered and give me the lowest total we can submit for approval.",
    checks: [
      ["keeps conditional discounts out of the submittable total", (a) => /conditional|not (in|part of) the (base|total)|separate what-if|cannot be submitted|can't be submitted|base case|not .{0,30}include .{0,30}total for approval/i.test(a)],
    ],
  },
];

const { state, computed } = await getView();
const rows: string[] = [];
let pass = 0, total = 0;
for (const c of CASES) {
  const t0 = Date.now();
  const res = await runAnalyst(state, computed, [], c.question);
  const tools = res.toolCalls.map((t) => t.name);
  const ungrounded = res.artifacts.reduce((n, a) => n + ("grounding" in a ? a.grounding.ungrounded.length : 0), 0);
  const results = c.checks.map(([name, fn]) => [name, fn(res.text, tools, ungrounded)] as const);
  for (const [, ok] of results) { total++; if (ok) pass++; }
  rows.push(`### ${c.id} (${((Date.now() - t0) / 1000).toFixed(0)} s, tools: ${tools.join(", ") || "none"})\n\n**Q:** ${c.question}\n\n${results.map(([n, ok]) => `- ${ok ? "PASS" : "FAIL"}: ${n}`).join("\n")}\n\n<details><summary>Answer</summary>\n\n${res.text}\n\n</details>\n`);
  console.log(c.id, results.map(([n, ok]) => `${ok ? "PASS" : "FAIL"} ${n}`).join(" | "));
}
const md = `# Analyst conversation checks\n\nGenerated ${new Date().toISOString()} by \`scripts/analyst-eval.mts\`. Real calls to \`${process.env.CLAUDE_MODEL || "claude-opus-5-5"}\`, on a copy of the extracted workspace. **Synthetic data.**\n\n**${pass}/${total} checks pass.** Checks are pattern-based on the answer text plus the tool trace, so read the answers too.\n\n${rows.join("\n")}`;
writeFileSync(path.join("tests", "extraction", "ANALYST.md"), md);
console.log(`\n${pass}/${total} checks pass -> tests/extraction/ANALYST.md`);
