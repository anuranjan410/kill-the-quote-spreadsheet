# AERCHAIN — KILL THE QUOTE SPREADSHEET
## Master Project Context & Implementation Handoff

> Standalone interview project. Not connected to any other project on this machine.
> Source: handoff prepared with ChatGPT (B1–B6), saved here verbatim-in-substance on 2026-12-21.
> Original brief: `source_material/Aerchain-Product-Assignment.pdf`.

**Project:** Aerchain Product Management Take-Home Assignment
**Working product name:** Evidence-backed Sourcing Decision Intelligence
**Project owner:** Anuranjan Kumar
**Clock:** 48 hours, started 21 Dec 2026 13:00 IST → **submit by 23 Dec 2026 13:00 IST** (see `docs/SUBMISSION_PLAN.md`)
**Status:** B1–B6 strategy/prep done (B5 .docx and B6 .xlsx are NOT yet in this folder). B7 implementation is next.

---

## 1. The assignment

A buyer needs quotes for 30 line items of corrugated packaging and sends an RFQ to five suppliers. Replies come back as:

- Excel quote that ignores the buyer template.
- PDF quote with commercial terms and discounts in footnotes.
- Word doc with prices and terms in prose.
- Photo of a printed rate card, taken at an angle.
- Email with free-text pricing, shorthand, references to last year's rates.
- A revised quote and a clarification from one supplier.

End-to-end flow Aerchain expects:

1. Buyer creates an RFx with an AI copilot (scope, 30 lines, questionnaire, terms).
2. RFx goes to five suppliers (channel may be stubbed).
3. Suppliers reply in any format.
4. System reads and extracts responses.
5. Maps supplier lines to RFx lines.
6. Normalises prices, units, currency, commercial terms.
7. Side-by-side comparison, with questionnaire answers and attachments alongside numbers.
8. Buyer asks questions in natural language.
9. Grounded answers, tables, charts, exports.
10. Award scenarios → defensible award decision.

**Hard rule from the brief:** stub the plumbing (SMTP etc.), but the AI loops must be real. No faked extraction, no faked reasoning, no hardcoded demo answers.

**What they grade (from the PDF):** the ugly edges (angled photo, 27 of 30 lines quoted, USD quote, "per box" vs "per 100 pieces"), trust (would a buyer with ₹4 crore on the line act on this screen?), judgment and taste (why you decided what you decided). Also: "if the interesting problem was somewhere else, tell us."

## 2. Deliverables

From the email:

| Deliverable | What we provide |
|---|---|
| Recorded video | Loom or Google Drive walkthrough of the build |
| Live link to build | Running app URL |
| Document / PPT | Product, problem, design, architecture, decisions, what was built |
| Hosting link | Where the app is hosted |

From the PDF: working prototype for a live demo they drive; recorded walkthrough of the analyst conversation; one-page note on decisions and deliberate exclusions.

Submission form link: **pending — Aerchain will send it later.**

All links must be viewable by anyone with the link.

## 3. Product strategy

**Thesis / promise:** Turn unstructured supplier quotations into verified, comparable and explainable sourcing decisions, while keeping buyers in control.

Document intelligence is the entry point. Comparability, qualification, constraint-aware allocation and decision evidence are the real value.

**Three differentiators**
1. Evidence-backed bid intelligence — critical values link to the source document and location.
2. Ambiguity resolution — flag missing, conflicting, unclear data instead of guessing.
3. Buyer-controlled award scenarios — single and split awards under qualification, MOQ, capacity, delivery constraints.

**Principles**
- Unknown is not zero.
- AI suggestions are not verified facts.
- Supplier claims are not independent verification.
- A revised offer does not erase the original.
- No universal latest-file-wins rule.
- Conditional discounts are not assumed.
- Currency conversion needs an approved FX rate and timestamp.
- Freight is not allocated without an approved basis.
- No false landed-cost figure.
- No cross-supplier data leakage.
- No autonomous award or AI approval.
- Every critical field keeps evidence and review history.

## 4. Personas (simulated, not real interviews)

| Persona | Role | Pain |
|---|---|---|
| Priya | Category Manager | Manual comparison, sourcing delays |
| Rahul | Procurement Analyst | Repetitive extraction and reconciliation |
| Meera | Quality Manager | Missing evidence, hidden non-compliance |
| Amit | Finance / Approver | Can't trust unsupported savings |
| Sanjay | Supplier Rep | Different buyer formats, repeated questions |

Hypotheses (not research findings): analysts spend lots of time retyping; units/currency/pricing basis differ; terms hide in footnotes; buyers need reasons for qualified/disqualified; cheapest quote ≠ best feasible award; buyers must defend decisions to leadership and finance.

## 5. Workstream history (internal labels, not Aerchain's)

- **B1 Opportunity brainstorm.** Scoring: value 30%, commercial impact 30%, AI feasibility 20%, effort 20% (inverse). Picked evidence-backed bid intelligence, normalisation, clarification, explainable award.
- **B2 Failure-first.** Hypothetical ₹4 crore failure across RFx, extraction, mapping, normalisation, qualification, capacity, award, approval. Controls: unresolved evidence blocks affected decisions; deterministic calculations; traceable corrections.
- **B3 Differentiation.** The three differentiators above. Demo: upload → inspect evidence → resolve exceptions → clarification → updated comparison → scenarios → decision history.
- **B4 Simulated adversarial council** (buyer, procurement head, supplier, CFO, AI architect, quality, security, product exec). Conclusion: AI recommends, buyer reviews, authorised approver awards.
- **B5 Product blueprint** — `Aerchain_B5_Product_Blueprint_and_Operating_Manual.docx` (**not yet copied here**).
- **B6 Dataset and test register** — `Aerchain_B6_Master_Dataset_and_Test_Register.xlsx` (**not yet copied here**). 30 RFQ lines, 5 fictional suppliers, 150 supplier-line quote records, 344,000 total units, 16 buyer policies, 7 source document records, award scenarios, clarification/revision events, analyst prompts, security tests, acceptance criteria. All synthetic.

### Suppliers and formats

| Supplier | Format | Special case |
|---|---|---|
| Northstar | Excel | Formula/cache discrepancy |
| PrimeCorr | PDF | Conditional discount, freight terms |
| EcoBoard | Word | Prose terms, missing lines, alternative spec |
| MetroPack | Photo | Angled image, unreadable price, USD |
| Zenith | Email + revised Excel + clarification | Revision authority, conflicting historical offer |

### Seeded exceptions

- **Northstar L05** — raw ₹4,300 per 100 pcs; derived ₹43/pc. Formula/cache mismatch → buyer review. Never silently replace the raw value.
- **PrimeCorr discount** — 2% only if accepted event value > ₹10,00,000. Excluded from base case until met.
- **EcoBoard L30** — quotes 5-ply where RFQ needs 7-ply. Needs technical approval; not auto-comparable.
- **MetroPack L13** — OCR candidate USD 0.669/unit. Not verified; needs typed supplier confirmation.
- **Zenith L08** — Revision 1 authoritative after clarification: ₹40.65/unit. Keep original email and revised file; clear the stale conflict once clarification is accepted.

B6 limits: no complete field-level golden truth, source locators unverified, calculations/qualification/allocations/tests not executed, no measured metrics. Don't call the 150 records "1,500 verified field records" (that's a target).

## 6. Workflow

Purchase intake → AI RFx copilot → requirement validation → buyer approval and release → supplier submissions → document preservation and classification → AI extraction and line mapping → evidence and exception review → clarification / revision → deterministic normalisation → qualification and capacity checks → comparison → award scenarios → NL sourcing analyst → buyer approval → decision ledger and export.

## 7. Who does what

| Activity | Mechanism |
|---|---|
| Read PDF/XLSX/DOCX/image/email | Parsers + OCR/vision + LLM |
| Interpret supplier language | LLM |
| Map supplier line → RFQ line | AI proposal + validation |
| Flag ambiguity / missing data | AI + rules |
| Currency, UOM, discounts, freight, comparable cost | Deterministic code |
| Mandatory qualification | Rules engine |
| MOQ, capacity | Deterministic code |
| Feasible allocations | Constraint solver |
| Explain results | Grounded AI analyst (calls tools, does not do arithmetic itself) |
| Resolve material exceptions | Human reviewer |
| Approve award | Authorised human |

## 8. Statuses and commercial rules

- Extraction: VERIFIED, NEEDS_REVIEW, NOT_STATED, CONFLICTING, EXTRACTION_FAILED, NOT_APPLICABLE
- Comparability: COMPARABLE, PARTIALLY_COMPARABLE, BLOCKED
- Qualification: PASS, FAIL, NEEDS_REVIEW, NOT_STATED, NOT_APPLICABLE
- Award: FEASIBLE, INFEASIBLE, NEEDS_REVIEW, PENDING_APPROVAL, APPROVED, REJECTED

Rules: convert INR to a defined common unit before comparing; USD blocked until approved FX supplied; unknown cost ≠ 0; conditional discounts only when condition met; tax per buyer policy; freight-at-actuals disclosed separately unless approved basis; one-time tooling separate; rebates separate unless policy allows; tiered prices need all-units vs incremental confirmation; say "total landed cost" only when all components exist, else "normalised quoted cost".

## 9. B7 implementation plan

- **B7-A Foundation** — app shell, RFQ workspace, data models, schema, document registry, submissions/revisions, audit events.
- **B7-B Ingestion + AI extraction** — XLSX, PDF, DOCX, JPG, EML. Fields: supplier, line mapping, description, qty, UOM, unit price, currency, pricing basis, MOQ, lead time, freight, conditions. Each critical field links to evidence.
- **B7-C Normalisation + qualification** — UOM, FX, conditional discounts, freight/tax, extra charges, technical/certification checks, MOQ/capacity, delivery.
- **B7-D Award engine + analyst** — lowest eligible, single, split, capacity/MOQ/delivery-constrained, infeasibility reporting; NL questions with grounded answers, tables, charts.
- **B7-E Approval, security, audit** — review/correct/reject, clarification, revisions, approve/reject, roles, supplier isolation, prompt-injection defence, immutable originals, decision ledger.
- **B7-F Testing + demo readiness** — extraction golden set, normalisation, qualification, allocation, analyst grounding, security, e2e. No test marked passed without execution evidence.

**First vertical slice:** open RFQ → upload Northstar Excel → extract → map to RFQ line → show evidence → flag L05 → buyer corrects → deterministic recalc → show result + open exceptions → save decision + audit. Then expand to the other four suppliers.

## 10. API sketch

GET /api/rfqs · GET /api/rfqs/{id} · GET /api/rfqs/{id}/suppliers · POST /api/rfqs/{id}/submissions · POST /api/submissions/{id}/documents · POST /api/documents/{id}/extract · GET /api/documents/{id}/extraction · POST /api/quote-lines/{id}/review · POST /api/submissions/{id}/normalise · GET /api/rfqs/{id}/comparison · GET /api/rfqs/{id}/decisions

Long-running extraction → async job with visible state.

## 11. Screens

Dashboard · RFQ builder (copilot) · Submission inbox · Document + evidence review · Bid comparison · Qualification + exceptions · Award scenario planner · NL analyst · Decision ledger · Export.

## 12. Acceptance targets (proposed, NOT measured)

Critical-field precision ≥98%, recall ≥95%, evidence mapping ≥98%, line mapping ≥95%, calculation accuracy 100%, false mandatory qualification passes 0, invalid allocations 0, stale recommendations 0, unauthorised actions 0, cross-supplier leakage 0.

## 13. Out of scope

ERP/PO integration, live supplier portal, real email sending, live market price feeds, autonomous negotiation, predictive supplier failure, cross-customer intelligence, autonomous award approval, enterprise integrations.

## 14. Demo story

Open: 30 lines, 5 suppliers, 5 formats → extraction runs → open source doc and show evidence behind a value → Northstar L05 discrepancy → normalisation with exclusions disclosed → qualification failure / technical review → analyst finds feasible split award among qualified suppliers under capacity/delivery → decision ledger shows what buyer reviewed, changed, approved → close on deliberate exclusions and next steps. No hardcoded answers.

## 15. Honesty rules

Label all data synthetic. Simulated discovery ≠ interviews. Targets ≠ results. Defined test ≠ passed test. Defined scenario ≠ executed allocation. Screenshot ≠ running app. Deployed frontend ≠ proof the AI backend works. Don't call a locator exact until checked. Don't claim production readiness.

## 16. Definition of done

- [ ] App runs and is hosted
- [ ] Buyer opens the RFQ (and can draft one with the copilot)
- [ ] Five supplier submissions processed, all five formats
- [ ] Real AI extraction, values carry source evidence
- [ ] Ambiguous values flagged
- [ ] Deterministic normalisation
- [ ] Qualification rules run
- [ ] Award scenarios run and respect constraints
- [ ] Analyst answers from actual app data (text, table, chart, export)
- [ ] Review and approval history kept
- [ ] Critical security tests pass
- [ ] Extraction accuracy measured against golden truth
- [ ] Full walkthrough recorded + analyst conversation recorded
- [ ] One-page design note ready
- [ ] Document/PPT ready
- [ ] All submission links tested in an incognito window
