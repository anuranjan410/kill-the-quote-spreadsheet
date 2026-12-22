# Council review 02: Procurement and strategic sourcing expert

Seat: 15 years direct-materials sourcing. Scope: PRD, ARCHITECTURE, `src/lib/compute`, `src/lib/award`, `src/lib/seed/rfq.ts`. I did not open `source_material/`, did not run the live site, and made no paid calls.
Labels: **Verified** = seen in the files named. **Opinion** = my judgment.

## Position

The extraction and evidence layer is what a buyer would want: a number traces to the supplier's own words, missing is never zero, USD is blocked without an approved rate, and conditional discounts stay out of the base case. **Verified** (PRD R5, R14, R15, R27).

The commercial layer is thinner than it looks. "Cheapest eligible quote per line, with capacity moves" is a price-ranking tool, not an award tool. Real awards rest on total landed cost, supplier risk and negotiation, and the prototype handles those only through caveats. I'd use it for the clerical 70% (retyping, unit conversion, audit trail). I would not let it recommend an award. **Opinion.**

## Top 3 findings

**1. The award metric is unit price, not total landed cost. Freight is a footnote, and the freight allowance is not a quote.**
- **Verified:** `compute/index.ts` ~L294-296 adds "Freight extra" as a caveat string only. `award/scenarios.ts` ranks `options` by `price` and sorts ascending. The only freight lever is one blanket `freightAllowancePct` (0-30, in `award/params.ts`), applied to every freight-extra supplier alike.
- **Verified:** `ScenarioResult.total` and `supplierTotals` are ex-GST, ex-freight rupee sums. The RFQ itself says "ex-GST" and "state clearly if freight is extra" (`seed/rfq.ts`). Quote validity (`validityDays`) is extracted but I found no check against the award date.
- **Opinion:** A supplier that is 2% cheaper ex-freight and ships 400 km further is often more expensive delivered. For heavy, bulky corrugated, freight can be 4-8% of value, so the ranking can flip. A buyer would distrust any "cheapest" that mixes FOR-delivered and ex-works prices on one scale. Payment terms (60 days vs 30) carry a real financing cost and are a pass/fail gate here, not a price adjustment.

**2. Qualification is a regex on free text, so a supplier can be wrongly kept or wrongly dropped, and "qualified" means "cheapest passes".**
- **Verified:** `compute/qualify.ts` decides yes/no with regexes (`REFUSAL`, `YES`) over the answer text. `YES` matches loose words like `available`, `included` and `agree`, so "BCT reports available at extra cost" scores PASS. Q6 turns "yes/no" into a pass, and a supplier that says "accept" is treated as accepting 60-day terms.
- **Verified:** Lead time takes the slow end of a range, which is the right instinct. Capacity (Q4) is "INFO", parsed from free text, and "not stated" means no limit is applied (`scenarios.ts` notes). So a supplier that hides its capacity gets the most volume.
- **Verified:** There is no supplier scorecard, past performance, quality PPM, OTIF, financial health, or single-source risk. The "historical contract" is one seed reference rate (`HISTORICAL_CONTRACTS`, first entry) shown as a baseline.
- **Opinion:** Qualification gates in real practice are evidence-based (certificate on file, audit result, approved vendor list). Here an ISO answer is checked against an extracted certificate date, which is good, but the rest is language parsing. A buyer would want "unclear" to block, not default toward award eligibility.

**3. Award logic is single-pass price optimisation with no split rules, no volume tiers, no negotiation loop and thin approval governance.**
- **Verified:** MOQ is binary. `cell.moq > line.qty` sets `moqConflict` and `optionsFor` drops the cell (`scenarios.ts`). There is no "buy up to MOQ and consume over two quarters" option, no price tiers by quantity, and no cost to compare a higher-MOQ cheap quote against the next-best.
- **Verified:** Capacity moves reassign whole lines to the next-cheapest supplier. There is no minimum split share (e.g. 70/30), no incumbent-protection rule and no per-line dual sourcing. `maxSuppliers` limits supplier count but not share.
- **Verified:** Conditional discounts are excluded by default and only applied when a rupee threshold in the condition text can be parsed (`/₹\s*([\d,]+)/`). Volume-bundle discounts that reshape the optimum are never solved for. The award is not re-optimised around them.
- **Verified:** Approval is one buyer-submit and one approver-approve with a PIN (`api/award/route.ts`, ARCHITECTURE section 7). The role is "a switch sent as headers". I found no value thresholds, no delegation of authority matrix, no requirement for a second approver on high-value awards, no check that submitter and approver differ, and no category policy.
- **Opinion:** Experienced buyers don't award off first-round quotes. The prototype has no BAFO / negotiation round, no counter-offer record and no "what would it take" lever, and negotiation is where most savings come from. It also has no re-quote of the same RFQ after clarification, only superseding documents (R9).

## Workflows that do not match how real buyers work

| Prototype | Real practice |
|---|---|
| Supplier list is fixed to five known suppliers (**Verified**, seed). No supplier discovery, approved-vendor-list check or new-vendor onboarding. | RFx begins from the approved-vendor list and a sourcing strategy (incumbent, challenger, risk). |
| One RFQ lists 30 lines with no incoterm field. "Delivery FOR plant" is free text (**Verified**, `seed/rfq.ts`). | Incoterms, delivery splits, call-off schedules and packing are structured fields. |
| Clarification is one email per supplier, and the supplier replies out of band (R22, **Verified**). Supplier-facing screens are a non-goal. | Clarifications are shared across bidders on equal terms (Q&A addendum) to keep the event fair. A per-supplier private email can break level-field rules. |
| Price outliers use a 0.3x to 3x band around the median (**Verified**, `compute/index.ts`). | Buyers use should-cost, index-linked price (e.g. kraft paper price) and last-PO price. Corrugated pricing moves with paper indices, and the prototype has no index clause. |
| FX is one approved USD rate, "latest wins" (`latestFx`, **Verified**). | FX exposure uses a rate date, a hedge or a band, and a price-adjustment clause. |
| GST handled as a caveat; the stale-GST check is a hard-coded 5% note (**Verified**). | Input tax credit means GST is usually neutral. Cross-state IGST vs CGST/SGST and reverse-charge are where it bites, and none is modelled (**Opinion**). |
| Confidence rests on "checked = matches the document" (PRD section 4). | Buyers also need "checked = commercially sensible". PRD admits it does not judge price. |

## What an experienced buyer would distrust

1. A "total" that omits freight, tax, tooling or die cost (die-cut lines L10-L12, L24, L25 carry one-off die charges in real life; no field exists, **Verified** by types).
2. Rankings where a missing capacity answer helps the supplier.
3. A single synthetic dataset (30 lines, five suppliers) producing "all 174 lines found" as proof. The PRD itself says it is not evidence for real documents (**Verified**).
4. Roles that are "a switch", so segregation of duties is not enforced (**Verified**, ARCHITECTURE section 7).
5. No sign that anyone from procurement was interviewed (PRD section 1: "No interviews were held", **Verified**).

## Strongest counter-argument

For a mid-size buyer, the pain really is retyping and unit errors, which the PRD names. Total landed cost needs data most buyers keep in their own head or in ERP, and a tool that does the reliable 70% and flags the rest is more useful than one that models freight from guesses. The prototype is also honest about its limits: it labels hypotheticals, refuses to submit what-ifs and blocks unapproved FX. A tool that refuses to guess is better than one that guesses confidently. **Opinion.** I accept this for the "comparison" pitch. It does not cover the "award" pitch.

## Recommendations (ranked)

1. **Add a landed-cost view with per-supplier freight, payment-terms cost and tax as explicit inputs.** Rank the award on landed cost, not unit price, and show both. Keep every input labelled "buyer-entered" or "supplier-quoted". This changes award results most and is the cheapest to build on the existing `freightAllowancePct` and `paymentTermsDays` fields.
2. **Make qualification evidence-first and fail-closed.** "Unclear" and "not stated" for capacity should block or cap the supplier, not default to unlimited. Replace loose `YES` matching with a structured question response plus a document reference, and add a minimum split share and an incumbent option to the allocator.
3. **Add governance: value thresholds, submitter not equal to approver, and a negotiation round.** Record a BAFO request and counter-offer against a quote, re-run the scenario, and show the saving. Also let clarifications be shared as one addendum to all bidders, to keep the event fair.

## Limits of this review

I did not run the live site and did not read `tests/extraction` results beyond the PRD's summary. I judged the logic from reading the code, not by exercising it, so edge cases in `merge.ts`, `analyst` and `clarify` are unreviewed. No file other than this one was changed.
