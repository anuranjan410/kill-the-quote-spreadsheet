import { z } from "zod";

/** Scenario parameters accepted from the client (award, export). */
export const ParamsSchema = z.object({
  qualification: z.enum(["pass_only", "pass_and_review", "any"]).optional(),
  excludeSuppliers: z.array(z.string()).optional(),
  onlySuppliers: z.array(z.string()).optional(),
  includePartial: z.boolean().optional(),
  maxSuppliers: z.number().int().min(1).max(5).nullable().optional(),
  applyCapacity: z.boolean().optional(),
  applyConditionalDiscounts: z.boolean().optional(),
  freightAllowancePct: z.number().min(0).max(30).nullable().optional(),
  hypotheticalUsdInr: z.number().positive().max(200).nullable().optional(),
  lines: z.array(z.string()).optional(),
});
