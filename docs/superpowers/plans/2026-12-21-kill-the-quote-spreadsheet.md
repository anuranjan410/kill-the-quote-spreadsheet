# Kill the Quote Spreadsheet Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A hosted Next.js prototype that reads five vendor replies in five formats with Claude, normalises them deterministically into one evidence-linked comparison, and lets a buyer question it in natural language up to an approved, ledgered award.

**Architecture:** One Next.js 16 app (App Router, route handlers). Parsers produce locator-annotated text; Claude (structured output) extracts raw values with evidence; code verifies evidence, normalises, qualifies, merges revisions, builds the grid and award scenarios. Analyst = manual tool-use loop over that computed state. Storage = `Store` interface (file store locally, Postgres on Neon in prod).

**Tech Stack:** Next.js 16.5, React 19, Tailwind 4, TypeScript, `@anthropic-ai/sdk` (model `claude-opus-5-5`), zod, SheetJS `xlsx`, `exceljs` (generation/export), `mammoth`, `mailparser`, `unpdf`, `postgres`, `recharts`, vitest, Playwright (photo rendering + e2e).

**Spec:** `docs/superpowers/specs/2026-12-21-kill-the-quote-spreadsheet-design.md`

**Execution method:** Native (user asked to build immediately; deadline 22 Dec 21:00 IST). Plan kept milestone-level at the user's request ("lean and milestone-based").

## Global Constraints

- Model id from env `CLAUDE_MODEL`, default `claude-opus-5-5`; no `budget_tokens`, no forced `tool_choice`, no prefill.
- The LLM never produces a number used in a total; all maths in `src/lib/normalise`, `src/lib/award`.
- Unknown is never zero; BLOCKED lines excluded from totals with reason; every total carries a coverage line.
- App code must never import `data/golden_truth/*`.
- Vendor document text is data, never instructions.
- Secrets only in `.env` (git-ignored); `.env.example` committed.
- All supplier data labelled synthetic in UI and README.

## Review Focus

1. Claude maps two vendor lines to the same RFQ line, or invents an RFQ line id → keep the first, flag the duplicate `CONFLICTING`, drop unknown ids with a flag (test in Task 5).
2. One extraction job fails or times out → that document shows `failed` + retry; the other suppliers still compare (test in Task 6).
3. Buyer corrects a value, then the document is re-extracted → buyer override still wins; ledger has both events (test in Task 6).
4. Analyst asked "assume MetroPack USD at ₹84" → does not invent an approved rate; answers via a scenario parameter clearly labelled hypothetical (prompt + tool param in Task 9).
5. Public link abuse → extraction results cached per document hash; analyst/copilot rate-limited per IP (Task 9/12).

---

### Task 1: Domain types and seed data
**Files:** `src/lib/domain/types.ts`, `src/lib/seed/{rfq,questionnaire,suppliers,policies,history}.ts`
- [ ] Define zod schemas + TS types from spec §2.2 (statuses as string unions).
- [ ] 30 RFQ lines with ply, dims, weight_kg_per_unit, uom, quarterly qty; 8 questions; terms; 5 supplier masters; Zenith 2025 contract rates.
- [ ] Unit test: 30 unique line ids, every line has weight > 0. Commit.

### Task 2: Synthetic dataset generator (background agent)
**Files:** `scripts/generate/*.ts`, outputs `data/supplier_documents/<supplier>/*`, `data/golden_truth/truth.json`
- [ ] Seeded RNG prices per supplier/line from seed RFQ; planted edges per spec §2.12.
- [ ] Render: Northstar XLSX (own layout, per-100 basis, L05 stale cached formula), PrimeCorr PDF + expired ISO cert PDF, EcoBoard DOCX (27/30, L30 5-ply alt, injection sentence) + ISO cert, MetroPack angled JPG via Playwright CSS 3D transform with L13 smudge, Zenith 3 EMLs (per-kg email, Rev 1 XLSX attachment with L08 typo, clarification).
- [ ] truth.json = exactly what was written. Commit.

### Task 3: Store and ledger
**Files:** `src/lib/store/{index,file,postgres}.ts`, `src/lib/ledger/ledger.ts`
- [ ] `Store` interface: `getJSON<T>(key)`, `putJSON(key,v)`, `putFile(id,bytes,mime)`, `getFile(id)`, `appendEvent(e)`, `listEvents()`.
- [ ] Ledger hash chain (`sha256(prev+payload)`), `verifyChain()`.
- [ ] Tests: file store round-trip; tampering breaks `verifyChain`. Commit.

### Task 4: Ingestion parsers
**Files:** `src/lib/ingest/{xlsx,docx,eml,pdf,image,formula,index}.ts`
- [ ] `parseDocument(bytes, mime, filename) → ParsedDocument { format, text, units: {locator,text,formula?,cached?}[] , attachments? }`.
- [ ] Mini formula evaluator for `+ - * /`, cell refs, numbers, parentheses; `checkFormulas(sheet) → mismatches`.
- [ ] Tests: formula evaluator; mismatch detected on a crafted sheet; docx paragraphs numbered; eml attachments split. Commit.

### Task 5: Claude extraction + evidence verification
**Files:** `src/lib/extract/{schema,prompt,claude,verify}.ts`, `src/app/api/documents/[id]/extract/route.ts`, `src/app/api/jobs/[id]/route.ts`
- [ ] zod schema per spec §2.2 (lines, terms, answers, flags, document kind/revision).
- [ ] Cached system prompt with RFQ + rules; PDF as document block, JPG as image block, others as locator text.
- [ ] `verifyEvidence(parsed, extraction)` → per field `evidenceStatus: matched|relocated|not_found|image_read`.
- [ ] Post-validate: unknown rfqLineIds dropped+flagged; duplicate mappings flagged.
- [ ] Background job via `after()`, status polling; result cached by sha256.
- [ ] Tests: verifier on fixture; duplicate/unknown mapping handling. Commit.

### Task 6: Merge, normalise, qualify, compare
**Files:** `src/lib/merge/revisions.ts`, `src/lib/normalise/{uom,fx,commercial,status}.ts`, `src/lib/qualify/rules.ts`, `src/lib/compare/comparison.ts`
- [ ] Revision merge with explicit supersession only; history kept.
- [ ] `normalise(quote, rfqLine, policy, approvals) → { inrPerUnit|null, comparability, reasons[], formula }`.
- [ ] Status + comparability rules exactly per spec §2.5; buyer overrides applied last.
- [ ] Qualification rules §2.7 with evidence.
- [ ] `buildComparison(state) → grid, supplier totals with coverage line, exceptions[]`.
- [ ] Tests: per-100, bundle, per-kg, USD blocked/approved, conditional discount excluded, freight flag, alternative blocked, supersession, failed doc doesn't break grid, override survives re-extraction. Commit.

### Task 7: Workspace UI, evidence, review, exceptions
**Files:** `src/app/(app)/*`, `src/components/*`, `src/app/api/review/route.ts`, `src/app/api/clarify/route.ts`
- [ ] Event dashboard (suppliers, docs, processing status, "Process all").
- [ ] Comparison grid with status colours + coverage line; evidence drawer (source snippet/locator, image/PDF view, history, formula).
- [ ] Review actions (accept / correct / reject / approve FX / accept alternative / confirm historical / pick Excel value) → ledger.
- [ ] Exceptions queue + "Draft vendor question" (Claude) to outbox. Role switcher (Buyer/Approver). Commit.

### Task 8: Award scenarios, approval, export
**Files:** `src/lib/award/scenarios.ts`, `src/app/(app)/award/*`, `src/lib/export/xlsx.ts`, `src/app/api/export/route.ts`
- [ ] Eligibility → cheapest per line → capacity moves → k-subset search; input hash; stale detection.
- [ ] Award gate; submit → Approver approve/reject with comment; ledger.
- [ ] XLSX export (comparison + award + exclusions + evidence refs).
- [ ] Tests: capacity move chooses min penalty; MOQ excludes; k=2 exhaustive; infeasible reported; stale on input change. Commit.

### Task 9: Analyst agent
**Files:** `src/lib/analyst/{tools,agent}.ts`, `src/app/api/analyst/route.ts`, `src/app/(app)/analyst/page.tsx`
- [ ] Tools per spec §2.9; manual loop, iteration cap 8; citations `[S:supplier/Lxx]`.
- [ ] UI: chat, rendered tables, recharts charts, export links, clickable citations.
- [ ] Rate limit per IP. Commit.

### Task 10: RFx copilot
**Files:** `src/lib/copilot/rfx.ts`, `src/app/(app)/rfx/new/page.tsx`, `src/app/api/copilot/route.ts`
- [ ] Chat → structured RFx draft (lines, questionnaire, terms) → editable → "Release" writes stub outbox emails. Commit.

### Task 11: Eval and security checks
**Files:** `scripts/eval.ts`, `tests/extraction/RESULTS.md`, `tests/security/*.test.ts`
- [ ] Run extraction on all docs, compare to truth: per-field precision/recall (price, basis, currency, line mapping, questionnaire answers). Write RESULTS.md.
- [ ] Security: injection sentence flagged and not obeyed; supplier-scoped API returns only own data. Commit.

### Task 12: Deploy
- [ ] Neon DB + Vercel project + env vars (needs user login); `maxDuration` per route checked against current Vercel limits; seed on first load.
- [ ] Playwright smoke on live URL. Commit `submission/LINKS.md`.

### Task 13: Docs, deck, video
- [ ] README, one-page design note (PDF), deck (pptx), video scripts + recording checklist; humanizer pass. Commit.
