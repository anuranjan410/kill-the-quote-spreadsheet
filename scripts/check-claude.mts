import "dotenv/config";
import Anthropic from "@anthropic-ai/sdk";
import { z } from "zod";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
const client = new Anthropic();
const t = Date.now();
const r = await client.messages.parse({
  model: process.env.CLAUDE_MODEL ?? "claude-opus-5-5",
  max_tokens: 2000,
  output_config: { effort: "low", format: zodOutputFormat(z.object({ price: z.number().nullable(), unit: z.string() })) },
  messages: [{ role: "user", content: "Extract: '₹42/kg for the 5-ply'" }],
});
console.log(r.stop_reason, JSON.stringify(r.parsed_output), r.usage, (Date.now()-t)+"ms");
