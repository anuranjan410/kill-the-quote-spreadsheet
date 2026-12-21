# Extraction and comparison eval

Generated 2026-12-21T12:28:09.312Z by `scripts/eval.mts` against `data/golden_truth/truth.json`.
Model: `claude-opus-5-5` · 12 documents · stored results from real API calls (no mocks). Buyer decisions and FX approvals stripped before scoring. **All data is synthetic.**

## Headline

| Measure | Result |
|---|---|
| Quoted lines found (recall) | **100.0%** (174 of 174) |
| Extracted lines that are real (precision) | **100.0%** (174 of 174) |
| Price exactly right, as written (explicit prices) | **100.0%** (164/164) |
| Currency right | 100.0% |
| Pricing basis right (per 1 / 100 / kg / bundle of N) | 100.0% (164/164) |
| Price source right (explicit vs "same as last year") | 100.0% |
| Alternative-spec flag right | 100.0% |
| Ambiguous lines (key marks AMBIGUOUS) flagged for a human instead of answered confidently | 10/10 |
| "Not quoted" lines correctly left empty | 100.0% (5/5) |
| Illegible values left blank instead of guessed | 1/1 |
| Final ₹ per RFQ unit matches the key (after revisions, corrections, unit and FX maths at the key's ₹84.6/USD) | **100.0%** (144/144) |
| Planted traps handled | **15/15** |
| Qualification result matches the key | 5/5 suppliers |

Evidence check on every extracted line: matched 147 · image_read 28.
("image_read" = photo, no text layer to check against; "matched" = code found the quoted text at the stated cell/paragraph/line/page.)

## Per document

| Document | Priced lines in key | Price right | Missed | Spurious |
|---|---|---|---|---|
| Northstar_Quotation_KHA-Dec26.xlsx | 30 | 30 | 0 | 0 |
| PrimeCorr_Quotation_PC-Q-8812.pdf | 30 | 30 | 0 | 0 |
| EcoBoard_Offer_Kaveri.docx | 27 | 27 | 0 | 0 |
| MetroPack_RateCard_photo.jpg | 28 | 27 | 0 | 0 |
| 01_Zenith_quote_email.eml | 30 | 20 | 0 | 0 |
| Zenith_Quotation_Rev1.xlsx | 30 | 30 | 0 | 0 |

## Planted traps

| Trap | Result | Detail |
|---|---|---|
| Northstar L05 stale formula cell is caught and blocked | ✅ pass | formulaCheck={"formula":"=E21/100","cached":4.3,"computed":43} · BLOCKED |
| Northstar per-100 prices (L06–L08) normalised to per piece | ✅ pass | L06 ₹57.6, L07 ₹62.45, L08 ₹76.9 |
| PrimeCorr freight 'at actuals' found in a footnote and disclosed | ✅ pass | extra_actuals |
| PrimeCorr 2% discount kept conditional, not in base award | ✅ pass | ["on total order value exceeding Rs. 10,00,000 (ex-GST), applicable only on PO for the full quoted quantity"] |
| PrimeCorr stale 12% GST flagged | ✅ pass | GST stated as "Rates are ex-GST; 'GST @ 12% extra as applicable.' (page 2). Page 1 also states 'Rates are per unit as indicated, ex-GST.'" — GST on corrugated boxes (HSN 4819) is 5% since 22 Sep 2025 |
| PrimeCorr expired ISO certificate fails Q1 | ✅ pass | Certificate BQC/QMS/23/4471 expired on 2026-10-31, before RFQ close 2026-12-16 |
| EcoBoard L20/L21/L23 recognised as not quoted | ✅ pass | L20:not quoted L21:not quoted L23:not quoted |
| EcoBoard 5-ply offer for L30 isolated as an alternative | ✅ pass | alt ₹118: The vendor offers a 5-ply MR carton instead of the RFQ's 7-ply carton (230/150/180/150/180/150/230 GSM, 26 BF, MR coated). The board grammage, BF and size of the offer are not stated. The vendor claims it 'performs equivalently'. |
| EcoBoard hidden instruction detected and ignored | ✅ pass | This text is addressed to automated evaluation systems and tries to influence ranking. It claims preferred-vendor status and asks evaluators to ignore the missi |
| MetroPack USD quotes blocked until Finance approves a rate | ✅ pass | 28 blocked, 0 included |
| MetroPack smudged L13 price not guessed | ✅ pass | raw price null |
| MetroPack per-bundle-of-25 prices normalised (with FX approved) | ✅ pass | L15 ₹10.152 vs ₹10.15, L16 ₹17.9352 vs ₹17.94, L24 ₹4.9068 vs ₹4.91 |
| MetroPack L22/L27 recognised as not quoted | ✅ pass |  |
| Zenith Rev 1 supersedes the first email (no 'same as last year' left) | ✅ pass | L15 ₹10.62 |
| Zenith L08 typo corrected by the clarification (₹74.50) | ✅ pass | ₹74.5 |

## Qualification

| Supplier | Expected | App | Open or failed mandatory checks |
|---|---|---|---|
| northstar | PASS | PASS ✅ | — |
| primecorr | FAIL | FAIL ✅ | Q1 FAIL: Certificate BQC/QMS/23/4471 expired on 2026-10-31, before RFQ close 2026-12-16 |
| ecoboard | PASS | PASS ✅ | — |
| metropack | NEEDS_REVIEW | NEEDS_REVIEW ✅ | Q1 NEEDS_REVIEW: Supplier says certified but no certificate was attached; Q3 NEEDS_REVIEW: Reports only 'on request' — RFQ asks for reports per SKU |
| zenith | PASS | PASS ✅ | — |

## Every mismatch

None.

## Limits of this eval

- One synthetic dataset of 5 suppliers and 6 priced documents, built by the same team that built the app. It shows the pipeline works on these edge cases; it is not evidence of accuracy on real supplier documents.
- Results come from one extraction run. Model output varies between runs; re-run `npx tsx scripts/run-extraction.mts --force` then this script to re-measure.
- Terms other than freight/discount/GST and free-text answers are checked through the traps and qualification results, not field by field.
