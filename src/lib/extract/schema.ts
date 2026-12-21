import { z } from "zod";

// What the model returns. Flat, nullable fields keep the structured-output schema simple.
// The model copies values as written; it never converts units or currencies.

const Cite = {
  locator: z.string().describe('Where the value is: an xlsx cell like "Quotation!E9", a docx paragraph like "P12", an email line like "line 3", a PDF page like "page 2", or "image" for photos.'),
  quote: z.string().describe("Verbatim text copied from the source at that locator that contains the value (for images: the text exactly as you read it)."),
};

export const ModelLine = z.object({
  rfqLineId: z.string().nullable().describe("RFQ line id (L01..L30) this vendor line maps to, or null if it maps to none"),
  vendorRef: z.string().nullable(),
  vendorDescription: z.string(),
  price: z.number().nullable().describe("Price exactly as written (no conversion). null if not stated or unreadable."),
  currency: z.enum(["INR", "USD"]).nullable(),
  basisPer: z.number().nullable().describe("Quantity the price is for, e.g. 1, 100, 1000"),
  basisUnit: z.enum(["pcs", "sets", "rolls", "sheets", "kg", "bundle"]).nullable(),
  bundleSize: z.number().nullable().describe("Pieces per bundle when basisUnit is bundle"),
  priceSource: z.enum(["explicit", "historical_reference", "not_stated"]),
  moq: z.number().nullable(),
  isAlternative: z.boolean().describe("True if the vendor offers a different specification than the RFQ line asks for"),
  alternativeNote: z.string().nullable(),
  confidence: z.enum(["high", "medium", "low"]),
  notes: z.string().nullable().describe("Ambiguities, assumptions, legibility problems"),
  ...Cite,
});

export const ModelExtraction = z.object({
  documentKind: z.enum(["quote", "revision", "clarification", "certificate", "cover_email", "other"]),
  summary: z.string().describe("One or two sentences on what this document is"),
  revision: z.object({
    revisionLabel: z.string().nullable(),
    supersedes: z.enum(["all", "lines", "none"]).describe('"all" only if the document explicitly says it replaces earlier quotes in full'),
    supersededLines: z.array(z.string()),
    statement: z.string().nullable().describe("Verbatim supersession statement, if any"),
    locator: z.string().nullable(),
    quote: z.string().nullable(),
    corrections: z.array(
      z.object({
        rfqLineId: z.string(),
        price: z.number(),
        currency: z.enum(["INR", "USD"]),
        basisPer: z.number(),
        basisUnit: z.enum(["pcs", "sets", "rolls", "sheets", "kg", "bundle"]),
        ...Cite,
      }),
    ),
  }),
  lines: z.array(ModelLine),
  notQuoted: z.array(z.object({ rfqLineId: z.string(), reason: z.string(), locator: z.string().nullable(), quote: z.string().nullable() })),
  terms: z
    .object({
      freight: z.enum(["included", "extra_actuals", "extra_fixed", "not_stated"]),
      freightNote: z.string().nullable(),
      freightLocator: z.string().nullable(),
      freightQuote: z.string().nullable(),
      discounts: z.array(z.object({ pct: z.number(), condition: z.string().nullable(), ...Cite })),
      paymentTermsDays: z.number().nullable(),
      validityDays: z.number().nullable(),
      leadTimeDays: z.number().nullable(),
      gstNote: z.string().nullable(),
      currencyNote: z.string().nullable(),
    })
    .nullable(),
  answers: z.array(
    z.object({
      questionId: z.string(),
      answer: z.string().describe("The vendor's answer in a few words, as stated"),
      confidence: z.enum(["high", "medium", "low"]),
      ...Cite,
    }),
  ),
  certificates: z.array(
    z.object({
      type: z.string(),
      holder: z.string().nullable(),
      certNumber: z.string().nullable(),
      validUntil: z.string().nullable().describe("ISO date YYYY-MM-DD"),
      ...Cite,
    }),
  ),
  suspicious: z.array(z.object({ quote: z.string(), locator: z.string(), reason: z.string() })),
});

export type ModelExtractionT = z.infer<typeof ModelExtraction>;
