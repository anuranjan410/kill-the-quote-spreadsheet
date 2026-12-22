# Product requirements: Quote Desk

Status: prototype, 22 Dec 2026. All suppliers, prices and documents are synthetic.
Targets below are proposals. None has been measured on real users.

## 1. Problem

A buyer sends an RFQ for 30 lines to five suppliers. The replies arrive as a spreadsheet that ignores the template, a PDF, a Word letter, a photo of a rate card and an email chain. Someone retypes them into one spreadsheet, converts units and currency by hand, and chases suppliers by phone. When the award is large, the person approving it cannot easily see where each number came from.

Two things go wrong. It takes days. And a wrong number, such as a price per 100 read as a price per piece, a dollar price read as rupees, or a missing line read as zero, can reach an award unnoticed.

This is a working description of the problem, not a finding from interviews. No interviews were held.

## 2. Users

| User | What they need |
|---|---|
| Buyer | Get from replies to a comparison without retyping. Know which numbers to trust. Ask questions. Prepare an award. |
| Finance approver | Approve exchange rates and awards. See what an award's value rests on. |
| Supplier (indirect) | Receive one clear question about their own quote, not a long email chain. |

## 3. Goals

1. Put every supplier on the same lines, units and currency within minutes of the replies arriving.
2. Let anyone click any number and see the supplier's own words that it came from.
3. Never present an unchecked number as checked, and never convert a currency without an approved rate.
4. Let the buyer ask plain-language questions and get answers whose numbers come from code.
5. Record every decision so the award can be defended later.

## 4. Non-goals for this prototype

- Real email sending, real sign-in, multi-event management, supplier-facing screens, learning from corrections.
- Judging whether a supplier's price is good. The product shows that a number matches the supplier's document.

## 5. Requirements

Priority: P0 is needed for the demo, P1 is built and useful, P2 is not built.

### RFx drafting

| ID | Requirement | Priority | Status |
|---|---|---|---|
| R1 | The buyer describes a need in words and Claude drafts scope, lines, questionnaire, terms and a cover email. | P0 | Built |
| R2 | A line Claude cannot size is left blank and shown to the buyer. It is never invented. | P0 | Built |
| R3 | Release needs the buyer to confirm the assumptions, and writes to an outbox only. | P0 | Built |

### Reading replies

| ID | Requirement | Priority | Status |
|---|---|---|---|
| R4 | Read xlsx, pdf, docx, jpg photos and eml, including attachments inside emails. | P0 | Built |
| R5 | Every value carries a quote and a location. Code checks the number appears in the source text. | P0 | Built |
| R6 | A value found only far from the cited place, or not found, is flagged and sent to a person. | P0 | Built |
| R7 | Spreadsheet formulas are recomputed and compared with the stored value. | P0 | Built |
| R8 | Photos are labelled "AI read only", because code has no text to check. | P0 | Built |
| R9 | A later quote or clarification supersedes an earlier one, and the earlier one is marked superseded. | P0 | Built |
| R10 | Instruction-like text inside a supplier document is flagged and ignored. | P0 | Built |
| R11 | A second read of photo prices by another model. | P2 | Not built |
| R12 | Compare a document's stated total with the sum of its lines. | P2 | Not built |

### Comparison

| ID | Requirement | Priority | Status |
|---|---|---|---|
| R13 | Show all suppliers on the same lines, in rupees per RFQ unit, with questionnaire answers alongside. | P0 | Built |
| R14 | Convert units by rule (per 100, per kg, bundles). Missing is shown as missing, never as zero. | P0 | Built |
| R15 | A USD price stays blocked until a finance approver approves a rate with a source and date. | P0 | Built |
| R16 | A zero or an outlying price is held for review. | P1 | Built |
| R17 | A minimum order above the RFQ quantity makes the cell not awardable, with an explanation. | P1 | Built |
| R18 | Every number shows a short trail: what Claude read, what code checked, what a person decided. | P0 | Built |
| R19 | Table, heatmap and coverage views over the same numbers. | P1 | Built |

### Exceptions

| ID | Requirement | Priority | Status |
|---|---|---|---|
| R20 | Everything the system will not decide alone appears in one queue, ranked by severity. | P0 | Built |
| R21 | The buyer can accept, correct or reject an item with a reason, and undo it. | P0 | Built |
| R22 | Claude drafts one email per supplier, using only that supplier's facts. | P0 | Built |

### Analyst

| ID | Requirement | Priority | Status |
|---|---|---|---|
| R23 | Plain-language questions answered through tools over the real data. Totals come from code. | P0 | Built |
| R24 | Answers can include tables, charts and an Excel export. | P0 | Built |
| R25 | Source chips open the evidence. A chip that points at nothing is marked "not found". | P1 | Built |
| R26 | A what-if with an unapproved rate is labelled hypothetical and cannot be submitted. | P0 | Built |
| R27 | Conditional discounts never enter a recommendation. | P0 | Built |

### Award and audit

| ID | Requirement | Priority | Status |
|---|---|---|---|
| R28 | The buyer submits a scenario. Only the approver can approve or reject it. | P0 | Built |
| R29 | The approval screen shows how much of the value was checked by code, by a person, or is AI-read only. | P1 | Built |
| R30 | A supplier that failed a mandatory question cannot win a line without a logged override. | P0 | Built |
| R31 | If inputs change after submission, the award is marked stale. | P0 | Built |
| R32 | Every decision is written to a hash-chained ledger. | P0 | Built |

## 6. Success measures (proposed, not measured)

| Measure | Proposed target | How to measure |
|---|---|---|
| Time from last reply to a comparison the buyer trusts | Under 30 minutes | Timestamps in the ledger |
| Share of values checked by code | Above 90 percent excluding photos | Per-document check summary |
| Wrong values reaching an approved award | Zero | Post-award audit against source documents |
| Buyer corrections per event | Falling over time | Ledger |

On the synthetic set, the extraction eval found all 174 quoted lines, no invented ones, and every price right as written. That is a pipeline check on data I built. It is not evidence for real documents. See `tests/extraction/RESULTS.md`.

## 7. Risks

| Risk | Handling |
|---|---|
| The model misreads a photo and the buyer trusts it | Labelled AI read only, listed in exceptions, shown to the approver |
| A buyer reads "checked" as "correct" | The panel says it means the number matches the supplier's document, not that the price is right |
| Hidden instructions in a supplier file | Flagged and ignored; a security exception is raised |
| One supplier's data reaches another | Clarification drafts get only that supplier's facts |
| Public demo spends the owner's API budget | Demo passcode on every write and Claude call, rate limits, extraction cache |

## 8. Open questions

- How often are real replies outside templates, and how many lines does a typical event have? Unknown.
- Would a supplier confirming a corrected number (not just the buyer accepting it) be worth building? Untested.
