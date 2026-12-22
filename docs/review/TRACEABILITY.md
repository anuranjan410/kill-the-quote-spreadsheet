# Requirement traceability

Written for: the project owner and anyone reviewing the prototype.
Date: 22 Dec 2026. Source of requirements: `docs/prd/PRD.md` (R1 to R32). An agent drafted the file and test mapping by reading the code; I corrected it where I found it wrong.

How to read the status column:
- **Test passes** means a vitest test names the behaviour and passed in my run on 22 Dec (later 18 files, 145 tests; the 132 here was the count when this table was written, run from PowerShell).
- **Browser test, not run today** means a Playwright spec covers it. It passed on the live site on 22 Dec before the P0 and P1 changes; I have not re-run it since.
- **No test** means the behaviour exists in code but nothing checks it.
- Nothing here is marked as passing unless I ran it.

| R | Requirement | Where | Evidence | Status |
|---|---|---|---|---|
| R1 to R3 | Draft an RFQ from words; leave an unsizeable line blank; release needs confirmed assumptions and goes to an outbox only | `api/copilot/route.ts`, `lib/copilot/validate.ts` | `draft-validate.test.ts`. The model draft itself runs only in the paid `demo-path` spec | Test passes (validation). Model step not run today |
| R4 | Read xlsx, pdf, docx, jpg, eml and attachments | `lib/ingest/*`, `workspace/process.ts` | `ingest.test.ts` (formulas, email body and attachments). No unit test for pdf, docx or image parsing | Partial |
| R5, R6 | Each value has a quote and place; code checks it; far or missing flagged | `extract/verify.ts` | `verify.test.ts`, `trail.test.ts` | Test passes |
| R7 | Spreadsheet formulas recomputed | `ingest/formula.ts` | `ingest.test.ts`, `compute.test.ts` | Test passes |
| R8 | Photo values shown as AI-read only | `verify.ts`, `compute/index.ts` | `verify.test.ts`, `compute.test.ts`. Award submission now needs an acknowledgement for them (`evidence-gate.test.ts`) | Test passes |
| R9 | Revisions supersede older quotes | `compute/merge.ts` | `compute.test.ts` (including a conflict case) | Test passes |
| R10 | Instruction-like text in a file is flagged and ignored | `extract/prompt.ts`, `compute/merge.ts`, `compute/index.ts` | `review-gaps.test.ts` (SECURITY exception for EcoBoard, marked ignored). Whether the model obeyed the text is checked only by the stored extraction results | Test passes (flag). Model behaviour: stored eval only |
| R13, R14 | Same lines, units and currency; missing is never zero | `compute/index.ts`, `normalise.ts` | `compute.test.ts`, `compare-views.test.ts` | Test passes |
| R15 | USD blocked until finance approves a rate | `normalise.ts`, `api/review` | `compute.test.ts`, `security.test.ts` | Test passes |
| R16 | Zero or outlier price held | `compute/index.ts` | `compute.test.ts` | Test passes |
| R17 | MOQ above quantity is not awardable | `compute/index.ts` | `award.test.ts` | Test passes |
| R18 | Per-number trail | `compute/trail.ts`, cell drawer | `trail.test.ts`; a11y spec | Test passes. Browser test not run today |
| R19 | Table, heatmap, coverage views | `lib/compare/views.ts` | `compare-views.test.ts`; `compare-views.spec.ts` | Test passes. Browser test not run today |
| R20 | One ranked exceptions queue | `compute/index.ts`, `app/exceptions` | `demo-path` only; the ranking is not asserted | No test |
| R21 | Accept, correct, reject with reason; undo | `api/review/route.ts` | `compute.test.ts`, `security.test.ts` | Test passes |
| R22 | One clarification email per supplier, own facts only | `api/clarify/route.ts`, `clarify/facts.ts` | `security.test.ts` | Test passes |
| R23 | Analyst numbers come from tools | `lib/analyst/agent.ts`, `tools.ts` | Only the profile tool is tested. The tool loop and number grounding are not | No test |
| R24 | Tables, charts, Excel export | `analyst/tools.ts`, `export/xlsx.ts` | Export total, awarded lines and comparison rows match the scenario (`review-gaps.test.ts`). Chart grounding is not tested | Partial |
| R25 | Source chips resolve or show "not found" | `analyst/cite.ts` | `cite.test.ts`; `analyst-sources.spec.ts` | Test passes. Browser test not run today |
| R26, R27 | What-if FX not submittable; conditional discounts excluded | `award/params.ts`, `scenarios.ts` | `award.test.ts`, `security.test.ts` | Test passes |
| R28 | Buyer submits, only another person as approver decides | `api/award/route.ts` | `security.test.ts`. Roles are headers, not sign-in (decision D11) | Test passes. Not real authentication |
| R29 | Approver sees evidence levels | `award/evidence.ts` | `evidence-levels.test.ts` | Test passes |
| R30 | A failed mandatory answer cannot win without a logged override | `compute/qualify.ts`, `api/review` (`accept_answer`) | `review-gaps.test.ts`: excluded before the override, eligible after, ledger names who and why, approver role refused | Test passes |
| R31 | Stale award detected | `award/drift.ts` | `security.test.ts` | Test passes |
| R32 | Hash-chained ledger | `ledger/hash.ts`, stores | `store-contract.test.ts`, `store-ledger.test.ts`. Reset now archives the ledger. The Postgres store is not run in tests | Test passes (file store). Postgres: no test |
| R11, R12 | Priority 2, not built | none | none | Not built, as stated in the PRD |

## Added in the P0 and P1 pass

| Change | Test |
|---|---|
| Award refused when an awarded price has no matching quote; acknowledgement needed for photo, unmatched PDF or misplaced evidence | `evidence-gate.test.ts` |
| Finance actions refused in production when `APPROVER_PASSCODE` is unset | `security.test.ts` |
| Ledger reset archives the old events | `store-contract.test.ts` |
| No eligible supplier, duplicate document, export against the screen, award survives a new store instance | `review-gaps.test.ts` |

## Still not covered

- Ranking of the exceptions queue (R20), analyst tool loop and chart grounding (R23, R24).
- PDF, DOCX and image parsing as unit tests.
- Missing freight and tax ambiguity at award level.
- Page reload in a real browser.
- Postgres store behaviour, including the new archive table.
- Anything that needs a paid model call: the extraction eval is a stored result, and re-running it was not done.
