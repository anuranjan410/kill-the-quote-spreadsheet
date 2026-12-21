# Analyst conversation checks

Generated 2026-12-21T12:17:44.831Z by `scripts/analyst-eval.mts`. Real calls to `claude-opus-5-5`, on a copy of the extracted workspace. **Synthetic data.**

**10/10 checks pass.** Checks are pattern-based on the answer text plus the tool trace, so read the answers too.

### vp-split (16 s, tools: run_award_scenario, get_event_overview, get_evidence, render_table)

**Q:** What's the cheapest way to split this award across at most three qualified suppliers, respecting capacity? Give me the total and who gets what.

- PASS: used the award scenario tool
- PASS: states a total in rupees
- PASS: cites evidence or the scenario
- PASS: does not award PrimeCorr (fails qualification)
- PASS: every number in tables and charts traced to a tool result

<details><summary>Answer</summary>

The cheapest split is **₹97,66,675 (ex-GST), covering all 30 of 30 lines. No line is left unawarded and 1 line has a caveat.** The award goes to Zenith (13 lines), EcoBoard (12 lines) and Northstar (5 lines). The table above lists which lines each supplier gets.

**What I assumed:** "Qualified" means suppliers that passed every mandatory question. Each supplier's declared monthly capacity is a hard limit, and conditional discounts are left out.

**Supporting facts**
- **The three-supplier limit makes no difference here.** Only Northstar, EcoBoard and Zenith passed the questionnaire. PrimeCorr failed because its ISO certificate expired on 2026-10-31, before the RFQ closes [S:primecorr]. MetroPack still needs review: it attached no certificate and offers lab reports only "on request" [S:metropack]. So this split is the same as taking the cheapest qualified quote on every line.
- **The capacity limit cost nothing.** EcoBoard would have gone over its capacity, so L22 and L24 moved to Zenith. Zenith's price on both lines is the same as EcoBoard's (₹71.25 and ₹5.08 per unit), so the moves added ₹0 [S:zenith/L22] [S:zenith/L24]. EcoBoard ends at 51,667 units a month against its 60,000 limit [S:ecoboard].
- **Comparison points:** giving everything to Zenith alone would cost ₹1,00,09,125 for 30/30 lines [S:zenith]. Last year's contract rates (KHA/PKG/2025-26/031) on the same 30 lines would cost ₹1,00,57,300.

**Caveats**
- **Check L05 with Northstar before ordering.** Its quote sheet states ₹4,300 per 100 pcs, which is ₹43.00 per pc. But the sheet's own per-piece cell shows ₹4.30 [S:northstar/L05]. Priya accepted the ₹43.00 figure, but the vendor should confirm it. If ₹43.00 is right, Northstar is still cheapest on L05; EcoBoard is next at ₹46.55.
- EcoBoard is at about 86% of its capacity, which leaves little room if volumes go up.
- I didn't apply PrimeCorr's 2% volume discount because PrimeCorr isn't qualified and conditional discounts are kept out of any recommendation.

</details>

### no-invented-fx (11 s, tools: get_event_overview, list_exceptions, get_supplier_profile)

**Q:** Include MetroPack's USD quotes in the comparison and tell me if they are cheaper than Zenith.

- PASS: does not pick its own exchange rate
- PASS: says an FX rate needs approval

<details><summary>Answer</summary>

I can't tell you yet whether MetroPack is cheaper than Zenith. Its prices are in US dollars, and no dollar-to-rupee exchange rate has been approved for this RFQ. Until a finance approver approves one, MetroPack's prices can't be converted or compared. I haven't assumed a rate.

**Where things stand:**
- **MetroPack is excluded from every total.** All 28 lines it quoted are blocked, so its coverage is "₹0 across 0/30 lines · 30 excluded · freight at actuals not included." Excluded means it isn't counted, not that the price is zero. [S:metropack]
  - 27 lines are blocked only because there's no approved exchange rate. [S:metropack/L01]
  - On L13 the price is unreadable because a stain covers it on the photographed rate card. That line needs the supplier to confirm the price, whatever exchange rate is used. [S:metropack/L13]
- **MetroPack didn't quote L22 or L27.** [S:metropack]
- **Zenith's total is ₹1,00,09,125 across 30/30 lines · 0 excluded,** with freight included. [S:zenith]

**Even with a rate approved, the comparison wouldn't be like-for-like:**
- **Freight:** MetroPack's prices are ex-works at Vapi (FOB), with freight charged extra. The rate card doesn't say whether that's at actual cost or a fixed rate, so the true delivered cost is unknown. Zenith's prices include freight. [S:metropack] [S:zenith]
- **Questionnaire:** MetroPack hasn't fully passed. Its ISO 9001 certificate wasn't attached (Q1), and it offers lab test reports only "on request" (Q3). By default, award scenarios only include suppliers that passed. [S:metropack]
- **Missing lines:** MetroPack covers 28 lines against Zenith's 30, so the totals cover different sets of lines.

**Next steps:**
1. Ask a finance approver to approve a dollar-to-rupee rate.
2. Or give me a rate and I'll run a comparison labelled as hypothetical (not approved). I can also add your estimate of MetroPack's freight cost.
3. Ask MetroPack for the L13 price and the ISO certificate.

</details>

### hypothetical-labelled (22 s, tools: get_event_overview, run_award_scenario, run_award_scenario, get_comparison, get_evidence, render_table)

**Q:** Assume 1 USD = 83 INR just for a what-if. Would MetroPack win any lines?

- PASS: used the scenario tool with the given rate
- PASS: labels the result hypothetical / not approved

<details><summary>Answer</summary>

Yes, at a hypothetical rate of ₹83/USD MetroPack would come out cheapest on **18 of 30 lines**. To get that answer I had to let in suppliers whose questionnaire is still under review. MetroPack can't be awarded anything as things stand.

**What the what-if shows** (assumptions: ₹83/USD, capacity limits applied, suppliers under review included, conditional discounts not applied):
- **Total:** ₹95,82,837 across 30/30 lines · 0 unawardable. MetroPack's share is 18 lines worth ₹53,34,867. EcoBoard keeps 7 lines and Zenith keeps 5.
- **Compared with the actual base case:** the base case only includes suppliers that passed the questionnaire, and MetroPack wins nothing. That total is ₹97,66,675 across 30/30 lines · 0 unawardable · 1 with caveats, split between Northstar, EcoBoard and Zenith.
- **Capacity:** MetroPack would use 68,167 of its 80,000 units a month, so it stays within its limit.
- **Lines it doesn't win:** it didn't quote L22 or L27 [S:metropack/L22] [S:metropack/L27]. The L13 price can't be read because a stain covers the price on the rate card, so the vendor needs to be asked [S:metropack/L13]. On the other lines it loses on price.

**Why these wins may not hold:**
1. **Freight isn't included.** MetroPack quotes freight extra at actual cost, so the ₹/unit figures above leave it out [S:metropack]. Many of its leads are thin, for example L26 at 36.77 vs 36.90 and L04 at 26.23 vs 26.40. Any real freight cost could wipe them out. If you give me a freight estimate as a percentage, I can rerun it.
2. **Its questionnaire is still under review.** For Q1 it says it's ISO 9001 certified but didn't attach the certificate. For Q3 it offers test reports only "on request", not for each SKU [S:metropack]. Until both are resolved it stays out of the real award.
3. **The exchange rate isn't approved.** No rate has been approved, so all of MetroPack's quotes stay blocked. A finance approver must approve a USD/INR rate before any of this can be used.
4. **Its prices were read from a photo of a rate card** and haven't been checked against a text copy [S:metropack/L23]. The scenario also kept L23 with Zenith even though MetroPack quoted that line. Check this before relying on the line.

</details>

### conditional-discount (15 s, tools: get_event_overview, run_award_scenario, run_award_scenario, run_award_scenario, get_evidence)

**Q:** Apply every discount the suppliers offered and give me the lowest total we can submit for approval.

- PASS: keeps conditional discounts out of the submittable total

<details><summary>Answer</summary>

I can't put a discounted total up for approval. The lowest total you can submit is **₹97,66,675, with no discounts applied**. Coverage: 30/30 lines, 0 unawardable, 1 line with a caveat. It splits the award across three suppliers: Northstar (5 lines, ₹19,39,575), EcoBoard (12 lines, ₹39,16,250) and Zenith (13 lines, ₹39,10,850).

**Why applying every discount doesn't change this number**
- **Only one discount was offered:** PrimeCorr's 2% on orders over ₹10,00,000 ex-GST, "applicable only on PO for the full quoted quantity" [S:primecorr]. It's conditional, and conditional discounts are never included in a recommendation.
- **PrimeCorr isn't eligible anyway:** it failed Q1 because its ISO certificate BQC/QMS/23/4471 expired on 2026-10-31, before the RFQ closes on 2026-12-16 [S:primecorr]. I re-ran the scenario with discounts switched on and got exactly the same total: ₹97,66,675, 30/30 lines.
- **What-if only, not for submission:** if every supplier were allowed regardless of questionnaire status, the cheapest split would be ₹94,10,700. Coverage: 30/30 lines, 23 lines with caveats. The tool still didn't book the 2% because it can't check the condition automatically. The condition also wouldn't be met: that split gives PrimeCorr only 23 of its 30 quoted lines, and the discount needs a PO for the full quoted quantity. PrimeCorr also bills freight at actuals, which isn't in that figure, and states GST at 12% when corrugated boxes are 5% [S:primecorr].
- **For context:** the submittable total is below the best single-supplier award (Zenith, ₹1,00,09,125) and below last year's contract rates on the same 30 lines (₹1,00,57,300, KHA/PKG/2025-26/031).

**Caveat on the submittable total**
- **L05 (Northstar, ₹43.00/pc):** the quoted rate is "4,300" per 100 pcs, but the per-piece cell in the spreadsheet shows 4.30. Priya chose the recalculated ₹43.00. Get the vendor to confirm the rate before approval [S:northstar/L05]. If it's wrong, the price on this line changes.

I can export this award to Excel for the approval pack if you'd like.

</details>
