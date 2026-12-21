# Corrugated boxes in India: specification, pricing and commercial terms (2024–2026)

Research date: 21 Dec 2026. Sources: WebSearch/WebFetch only. Several primary sources could not be fetched: the DCMSME PDF failed its TLS check, FEFCO returned 403, and the Stronghold terms page returned 404. Where a claim depends on a search snippet rather than a fetched page, it is marked "(snippet)".

## 1. How corrugated boxes are specified

### Takeaway
A box spec is a set of fields: ply (3/5/7), the layer-by-layer paper build (GSM + BF for each liner and flute), flute profile(s), box style (usually RSC / FEFCO 0201), and **inside** dimensions L×W×H. Performance is stated as bursting strength (kg/cm²) and sometimes ECT/BCT. Two quotes that look identical can still differ on any of these fields, so the app should store the spec as structured fields, not just a description string.

### Cited Findings
- Flute height ranges (European, THIMM): F 0.6–0.9 mm, E 1.0–1.8 mm, B 2.2–3.0 mm, C 3.1–3.9 mm, A 4.0–5.0 mm — [THIMM](https://www.thimm.com/en/knowledge/corrugated-cardboard/) (snippet)
- US-standard table (Wikipedia), flutes per foot are roughly: A 33, B 47, C 39, E 90, F 128 (≈108/154/128/295/420 per metre). Its heights (B 3.2 mm, C 4.0 mm) are higher than the European figures. Flute count per length identifies a flute more reliably than caliper. Flute letters follow the order the flutes were invented, not their size — [Wikipedia: Corrugated fiberboard](https://en.wikipedia.com/wiki/Linerboard) (snippet)
- Ranked by height: A is the tallest, then C, then B, with E/F as micro-flutes — [MSU thesis](https://d.lib.msu.edu/etd/31531/OBJ/download) (snippet)
- Bursting factor (BF) = bursting strength × 1000 / GSM, and BF has no unit. Rearranged: burst strength of a paper ≈ BF × GSM / 1000, in the unit of the test reading (kg/cm² in India) — [Testronix](https://www.testronixinstruments.com/blog/how-is-bursting-strength-measured)
- Indian kraft is sold by BF and GSM grade, for example "120 GSM, 18 BF" brown kraft on IndiaMART, 16 BF packaging kraft, and burst index 18–40 — [IndiaMART brown paper](https://m.indiamart.com/impcat/brown-paper.html); [ExportersIndia 16 BF](https://www.exportersindia.com/product-detail/packaging-kraft-paper-16-bf-5486716.htm) (snippets)
- Price trackers also identify kraft grades as GSM + BF + mill location, e.g. "Natural Brown Ex-Ludhiana 100 GSM 25 BF (MG)" and "Ex-Muzaffarnagar 120–130 GSM 18/25 BF" — [Price-Watch](https://www.price-watch.ai/kraft-paper-prices/)
- A GeM tender for 5-ply double-wall boxes gives a separate GSM for the top liner, bottom liner and flute paper, plus the flute designation, lamination, print type and print colour. It also has a ±50% quantity option clause — [ICAR GeM bid 9559713](https://www.icar-iirr.org/Tenders/2026/GeM-Bidding-9559713.pdf); [NCPOR GeM bid](https://www.ncpor.res.in/upload/tenders/GEM%20BID%20-%20GEM2026B7086887.PDF) (snippets)
- Boxes are normally specified and ordered by **internal** dimensions, L×W×D/H. FEFCO publishes a recommendation for determining the internal dimensions of style 0201 (RSC) — [Wikipedia: Corrugated box design](https://en.wikipedia.com/wiki/Corrugated_box); [FEFCO Recommendation 101](https://www.fefco.org/sites/default/files/documents/RECOMMENDATIONS__101.pdf); [iPack measuring guide](https://ipack.com/blog/how-to-guide-measuring-boxes) (snippets)
- BCT estimate, simplified McKee: BCT = 5.87 × ECT × √(Z × t), where Z = box perimeter and t = board caliper. Westpak and Georgia Tech both say it is only a quick estimate. The full McKee form is BCT = 2.028·ECT^0.746·(√(D_MD·D_CD))^0.254·Z^0.492 — [Westpak](https://www.westpak.com/?p=126); [Georgia Tech](https://research.gatech.edu/sites/default/files/rbi/pdfs/Predicting%20Box%20Compression%20Strength_3.pdf) (snippets)
- ECT is considered a theoretically sounder test of board quality than bursting strength — [core.ac.uk paper](https://core.ac.uk/download/4672165.pdf) (snippet)
- Indian marketplace descriptions follow the pattern "3 Ply, 120 GSM Virgin Kraft, Top and Bottom style", "Regular Slotted, Brown, up to 10 kg", "Double Wall 5 Ply Laminated" — [IndiaMART Indore](https://m.indiamart.com/indore/corrugated-boxes.html); [IndiaMART Noida](https://m.indiamart.com/city/noida/corrugated-boxes.html); [IndiaMART Howrah](https://m.indiamart.com/howrah/corrugated-boxes.html)

### Inferences
- Plies follow the usual construction: 3-ply = 2 liners + 1 flute (single wall), 5-ply = 3 liners + 2 flutes (double wall), 7-ply = 4 liners + 3 flutes (triple wall). This is consistent with the "2-ply = 1 liner + 1 flute" description on [ProPac Tools](https://propactools.blogspot.com/2025/08/corrugated-box-weight-calculator-in.html) and with "Double Wall 5 Ply" listings.
- Suggested demo spec fields: `ply`, `flute_profile` (e.g. "B", "BC"), `top_liner_gsm/bf`, `flute_gsm/bf`, `inner_liner_gsm/bf` (and middle layers for 5/7-ply), `style` (RSC/0201, die-cut, top-and-bottom), `inner_L×W×H_mm`, `burst_strength_kg_cm2`, `print` (plain / 1–2 colour flexo), `lamination`.
- Dimension trap: vendors quote in inches (Parul, IndiaMART) or mm, and sometimes give outer instead of inner dimensions. The normaliser should store a unit and an inner/outer flag.

### Gaps
- I could not fetch the Indian standard for corrugated boxes (IS 2771 is commonly cited, but I did not verify its title or clauses). The DCMSME "Corrugated Paper Board & Boxes" PDF (https://dcmsme.gov.in/Corrugated%20Paper%20Board%20&%20Boxes%20by%20CSS%20Rao.pdf) failed on TLS.
- I found no verified Indian source tying ply to typical burst values (e.g. 3-ply ≈ X kg/cm²).

## 2. Pricing method: per kg vs per piece, box weight formula, conversion cost

### Takeaway
Indian box makers usually cost a box by its **weight × ₹/kg**. The weight comes from sheet area × total GSM, with flute GSM multiplied by a take-up factor, plus about 3% wastage. Buyers then get a per-piece price. Kraft paper is the main cost driver: ICCMA says a ₹4–5/kg rise in kraft adds 10–12% to finished box cost.

### Cited Findings
- ProPac Tools quotation-generator formula (Indian calculator, Jan 2026) — [ProPac Tools quotation generator](https://propactools.blogspot.com/2026/01/corrugated-box-quotation-generator.html):
  - Sheet length = 2(L+W) + margin, where margin = 60 mm if the sheet is ≤1780 mm, else 120 mm
  - Sheet width (deckle) = W + H + 30 mm
  - Area m² = length × width / 1,000,000
  - Total GSM = Σ liner GSM + Σ (flute GSM × take-up factor), with factors A 1.55, B 1.35, C 1.45, E 1.30, F 1.25
  - Weight kg = Area × Total GSM / 1000 × 1.03 (3% wastage/joint)
  - Cost per box = Weight × ₹/kg. GST presets are 5/12/18/28%, in exclusive or inclusive mode
- FEFCO gives take-up factors of A 1.50–1.55, B 1.30–1.35 and C ≈1.43, so the calculator's figures sit within FEFCO's ranges. FEFCO says the board maker can supply the exact sheet weight — [FEFCO](https://www.fefco.org/node/1588) (snippet; page returned 403 when fetched)
- ProPac's plate/sheet weight calculator covers 2- to 7-ply and includes "a 3% glue weight factor" — [ProPac Tools](https://propactools.blogspot.com/2025/08/corrugated-box-weight-calculator-in.html)
- Cost sensitivity (ICCMA President Rishabh Agarwal, Apr 2026): a kraft rise of about ₹4–5/kg means about 10–12% on finished box cost. Ink is up over 20%, PVA adhesive over 50%, and stitching wire, plastic and fuel over 10%, which together add 4–5% to conversion cost. The total impact is about 20%, and many large customers accepted the increases as force majeure — [Pulp & Paper Times](https://thepulpandpapertimes.com/news/paper-prices-push-corrugated-packaging-costs-up-by-1012-while-global-logistics-iccma-2465)
- Retail price-list markers (Parul Packaging, prices as of 18 Dec 2026, GST inclusive, free shipping) — [Parul Packaging](https://www.parulpackaging.com/blogs/news/corrugated-box-price-india-bulk-rate-guide):
  - Price per box falls by 30–40% when buying 500–1,000 instead of 50–100
  - 3→5 ply costs +35–55% per unit
  - 1-colour flexo print +₹2–5/box; full colour +₹8–20/box
  - Die-cut setup ₹2,000–5,000
  - Liner 150→120 GSM saves 10–15%
  - Reseller markup 15–30%; festive raw-material spikes +10–20%
- Quote comparability warning: a change in grade, size, packing or technical rating can make two quotes look the same while the products differ — [IndiaMART listing](https://m.indiamart.com/papercentre-ghaziabad) (snippet)

### Inferences
- **Worked example (my own calculation using the ProPac formula; not a sourced number):** 3-ply B-flute RSC, inner 400×300×300 mm, build 150/120/150 GSM.
  - Sheet = 2(700)+60 = 1460 mm × (300+300+30) = 630 mm, so area = 0.9198 m²
  - Total GSM = 150 + 120×1.35 + 150 = 462
  - Weight = 0.9198 × 462 / 1000 × 1.03 ≈ **0.438 kg**
  - At ₹45/kg, ≈ ₹19.7/box ex-GST
- The normaliser needs a per-kg ↔ per-piece converter that uses the vendor-stated box weight when one is given and falls back to the formula, marking the result "estimated".
- There is no published conversion-cost formula. In the demo, model the box ₹/kg as kraft ₹/kg plus a conversion margin. Using the sourced numbers below (kraft ~₹31–33/kg, boxes ~₹29–60/kg), the spread is about ₹10–25/kg. That spread is inferred, not sourced.

### Gaps
- I found no authoritative breakdown of paper share in box cost (the common "~60–70% is paper" claim is unverified).
- The ProPac factors come from a single blog calculator, not a standard.

## 3. Price ranges (₹/kg and per piece), 2024–2026

### Takeaway
Kraft paper (18 BF, ~120 GSM) lists at about ₹31–33/kg. It moved by single-digit percentages each quarter in 2024–25, then rose sharply in 2026: ₹4–5/kg in about Apr 2026, and +25–30% in under two months in UP by Sep 2026. IndiaMART corrugated box listings run about ₹29–60/kg. Per-piece prices range from ₹3–50 for 3-ply and ₹16–100 for 5-ply, depending on size and volume.

### Cited Findings
- Kraft basic price was ₹31.00/kg in Apr 2025 and trended down to Jul 2025 on weak demand. North India/West UP mills added ₹2/kg (May 2025) with little effect on the market. Emami Paper added ₹3,000/MT on virgin-fibre grades from 15 May 2025 — sources cited in search results include [Pulp & Paper Times kraft demand](https://thepulpandpapertimes.com/news/kraft-paper-demand-2318) and [Pulp & Paper Times price hike](https://thepulpandpapertimes.com/news/price-hike-2257) (snippets; I did not fetch the pages to confirm which item comes from which article)
- Price-Watch quarterly % changes, Ludhiana 100 GSM 25 BF: Q1'24 +8%, Q2'24 +7%, Q3'24 −1%, Q4'24 −1%, Q1'25 +3%, Q2'25 −5%, Q3'25 +0.2%, Q4'25 −1%, Q1'26 −2%, Q2'26 +3.5%, Q3'26 +4%. Outlook for Q4 2026 is "Highly Bullish". The page has internal inconsistencies, and absolute prices are paywalled — [Price-Watch](https://www.price-watch.ai/kraft-paper-prices/)
- Kraft rose about ₹4–5/kg "in recent weeks" (article dated 8 Apr 2026, linked to the West Asia crisis) — [Pulp & Paper Times / ICCMA](https://thepulpandpapertimes.com/news/paper-prices-push-corrugated-packaging-costs-up-by-1012-while-global-logistics-iccma-2465)
- Kraft prices rose about 25–30% in under two months, with high-BF grades rising more. Paper suppliers cut credit from 30–60 days to about 7 days (UP Corrugated Box Manufacturers Association, 28 Sep 2026) — [KNN India](https://knnindia.co.in/news/newsdetails/msme/kraft-paper-price-hikes-put-30000-corrugated-packaging-msmes-under-financial-pressure)
- Finished paper prices rose ₹2–6/kg, with mills citing LPG shortages and waste-paper costs (date not confirmed) — [PrintWeek](https://www.printweek.in/news/paper-prices-surge-in-india-61845) (snippet)
- Kraft listings: 120 GSM 18 BF ₹32/kg; Rajkot ₹33/kg; 16 BF ₹33–49/kg. All are undated marketplace listings — [IndiaMART](https://m.indiamart.com/impcat/brown-paper.html); [ExportersIndia](https://www.exportersindia.com/product-detail/packaging-kraft-paper-16-bf-5486716.htm) (snippets)
- Expert Market Research puts India kraft at USD 0.440/kg in Q1 2026, up from 0.420 in Q4 2025 — [EMR](https://www.expertmarketresearch.com/price-forecast/kraft-paper-price-trends) (snippet)
- Box ₹/kg listings:
  - 5-ply ₹40/kg — [Econovus](https://m.indiamart.com/econovuspackaging/)
  - 3-ply ₹45/kg — [Mansadevi](https://m.indiamart.com/mansadevienterprises)
  - 5-ply ₹29/kg — [Reha Packaging](https://m.indiamart.com/rehapackagingindustries/)
  - Plain shipping box ₹40/kg, export triple-wall ₹60/kg, 3-ply sheets ₹30/kg (various IndiaMART listings in the search results)
  - One ExportersIndia listing at ₹3.25/kg is probably a data error — [ExportersIndia](https://www.exportersindia.com/indian-suppliers/corrugated-shipping-boxes.htm)
  - All are snippets with undated listing prices
- Per-piece listings:
  - 3-ply ₹28/pc — [Prokas](https://m.indiamart.com/prokaspackagingindistries/corrugated-packaging-box.html)
  - 5-ply ₹7/pc — [Natraj](https://m.indiamart.com/natrajpackagers/corrugated-box.html); 5-ply ₹80/pc — [Pim](https://m.indiamart.com/pimpackaging/corrugated-box.html)
  - 3-ply ₹65/unit with MOQ 1000 — [TradeIndia](https://www.tradeindia.com/products/3-ply-box-c11280954.html)
  - Double-wall 5-ply ₹75/box (snippets)
- Parul Packaging (18 Dec 2026, GST-inclusive):
  - 3-ply 12×12×12 in: ₹49.87/box at 100, ₹43.75 at 1,000
  - 3-ply 8×6×4 in: ₹14.76 / ₹10.60
  - 5-ply 18×12×12 in: ₹99.76 at 50, ₹87.54 at 500
  - Indicative: 3-ply ~30×20×15 cm at 1,000 lots ₹22–35; 5-ply ₹35–55
  — [Parul Packaging](https://www.parulpackaging.com/blogs/news/corrugated-box-price-india-bulk-rate-guide)
- Historical context: kraft was about ₹31/kg in 2017 after a 23% three-month spike — [Business Standard 2017](https://business-standard.com/article/companies/23-rise-in-kraft-paper-price-hits-corrugated-box-manufacturers-hard-117032000519_1.html) (snippet)

### Inferences
- Demo kraft base: ₹30–34/kg for 2025 and ₹34–42/kg for late 2026 (the Sep 2026 +25–30% applied to ~₹32). This is extrapolated, not sourced.
- Demo box rates: ₹38–55/kg for plain 3/5-ply B2B in 2025 and ₹45–65/kg in late 2026. Spread the 5 vendors by about ±10–15%, and include one outlier.

### Gaps
- I found no verified, dated, absolute kraft ₹/kg series for 2024–2026: Price-Watch and ChemAnalyst are paywalled, and ICCMA publishes no price list I could find.
- I found no ICCMA or FCBM public price circulars.

## 4. GST on corrugated boxes (HSN 4819 10 / 4819 20)

### Takeaway
On corrugated cartons, boxes and cases (481910) and non-corrugated cartons (481920), GST dropped from **12% to 5% effective 22 Sep 2025** (56th GST Council meeting, 3 Sep 2025; Notification 9/2025-Central Tax (Rate) dated 17 Sep 2025, Schedule I entry 322). Kraft paper (4804) went **up** from 12% to 18% on the same date, creating an inverted duty structure. The demo should use 12% for invoices dated before 22 Sep 2025 and 5% from that date.

### Cited Findings
- Cartons, boxes and cases of corrugated/non-corrugated paper or paperboard moved 12% → 5%, and uncoated kraft paper/paperboard 12% → 18%, effective 22 Sep 2025 — [PrintWeek](https://www.printweek.in/news/some-paper-products-get-gst-relief-others-see-a-rise-60948)
- Government PIB document lists corrugated cases, cartons and boxes among the items at 5% — [PIB PDF](https://static.pib.gov.in/WriteReadData/specificdocs/documents/2025/sep/doc202595629301.pdf) (snippet)
- Schedule I entry 322 covers 481910 and 481920 at 5%. Schedule II entry 185 (18%) covers the rest of 4819 (e.g. paper bags 481940) — [TaxGuru](https://taxguru.in/?p=1101026); [Gujarat AAR on paper bags](https://taxguru.in/goods-and-service-tax/paper-bags-hsn-48194000-taxable-5-percent-entry-319-gujarat-aar.html); [Maharashtra copy of Notification 9/2025 dt 17.09.2025](https://www.mahagst.gov.in/public/uploads/mvatservices/1770972247MGST%20Rate%20Noti.%209%20of%202025%20dt.17.09.2025%20(1).pdf) (snippets)
- Notification 9/2025-CT(R) was later amended by 19/2025-CT(R) dated 31 Dec 2025. I did not check whether this touches 4819 — [TaxGuru](https://taxguru.in/?p=1106030) (snippet)
- The industry flags the inverted duty: boxes at 5% and kraft at 18% mean input-tax credit builds up and working capital is blocked, adding an estimated 4–6% (ICCMA) or 13% overall burden (UP association) — [Pulp & Paper Times](https://thepulpandpapertimes.com/news/paper-prices-push-corrugated-packaging-costs-up-by-1012-while-global-logistics-iccma-2465); [KNN India](https://knnindia.co.in/news/newsdetails/msme/kraft-paper-price-hikes-put-30000-corrugated-packaging-msmes-under-financial-pressure); [Lokmat Times](https://www.lokmattimes.com/aurangabad/gst-rates-on-corrugated-box-production-and-raw-materials-should-be-the-same)
- For transition-period invoices, the rate follows the time of supply (generally the invoice date) — [CAclubindia](https://www.caclubindia.com/forum/gst-new-rate-wef-22-09-2025-614192.asp) (snippet)

### Inferences
- Vendor quotes will mix "GST extra @5%", "GST inclusive" (Parul) and occasionally the stale 12%. The app should flag any 4819 10 quote dated on or after 22 Sep 2025 that shows 12% or 18%.

### Gaps
- I did not read the official CBIC gazette text directly; the entry number and date come from secondary sources and the Maharashtra copy (snippet).

## 5. Commercial terms and unit ambiguities

### Takeaway
Typical terms in Indian quotes:
- Ex-works or FOR destination
- GST extra
- Freight extra or "included for full truck"
- Validity date on the quote
- MOQ and pack-size price tiers
- Kraft-linked price revision, usually invoked informally as force majeure rather than a formal PVC formula

Units vary across per piece, per pack of 50/100/500/1000, and per kg. Dimensions come in inches or mm, inner or outer.

### Cited Findings
- Example terms from an Ahmedabad supplier: prices ex-works or stockyard, exclusive of GST; freight included only for full vehicle loads, otherwise borne by the customer even locally; quote valid until the date printed on it — [Stronghold Packaging terms](https://strongholdpackaging.odoo.com/terms) (snippet; the page returned 404 when fetched)
- PSU tender practice: prices FOR destination inclusive of taxes, duties, transport and packing, and evaluated on total landed cost — [BHEL tender](https://tenders.bhel.com/sites/default/files/COMBINED_COMML_0588_EHA_UKAI-2023-08-10-11%3A51%3A32.pdf) (snippet)
- GeM corrugated box bids include a ±50% quantity option clause — [ICAR GeM bid](https://www.icar-iirr.org/Tenders/2026/GeM-Bidding-9559713.pdf) (snippet)
- Retail MOQ: 100 boxes for 3-ply and 50 boxes for 5-ply. Pack tiers of 100/200/500/1,000/3,000/5,000; dispatch within 72 h; free shipping; GST inclusive — [Parul Packaging](https://www.parulpackaging.com/blogs/news/corrugated-box-price-india-bulk-rate-guide)
- MOQ 1000 on a TradeIndia 3-ply listing — [TradeIndia](https://www.tradeindia.com/products/3-ply-box-c11280954.html) (snippet)
- Payment terms in the supply chain: kraft mills have cut credit to box makers from 30–60 days to about 7 days, while box makers wait months for customer payment — [KNN India](https://knnindia.co.in/news/newsdetails/msme/kraft-paper-price-hikes-put-30000-corrugated-packaging-msmes-under-financial-pressure)
- Price revision in practice: large customers accepted 2026 increases as force majeure. ICCMA and FCBM historically demanded across-the-board increases (e.g. a minimum 23% in 2017) — [Pulp & Paper Times](https://thepulpandpapertimes.com/news/paper-prices-push-corrugated-packaging-costs-up-by-1012-while-global-logistics-iccma-2465); [Business Standard 2017](https://www.business-standard.com/article/news-ani/iccma-fcbm-demand-minimum-23-percent-price-increase-117032100937_1.html) (snippet)
- Unit mix in the market:
  - ₹/kg (IndiaMART: Econovus, Mansadevi, Reha)
  - ₹/piece (Prokas, Natraj)
  - ₹/pack of 50 or 100 alongside a per-box price (Parul)
  - ₹/unit with MOQ 1000 (TradeIndia)
  — sources as cited in section 3
- Quotation tools offer both GST-inclusive and GST-exclusive modes — [ProPac Tools](https://propactools.blogspot.com/2026/01/corrugated-box-quotation-generator.html)

### Inferences
- Five demo vendor personas:
  - (a) ₹/kg, ex-works, freight extra, GST 5% extra, 30 days credit
  - (b) ₹/piece, FOR destination, GST extra, 45 days
  - (c) ₹ per 1000 pcs, GST inclusive, advance payment
  - (d) ₹ per 100 pcs with an inch dimension spec and outer dimensions
  - (e) ₹/piece with a kraft-linked price-variation clause, 7-day validity and the stale 12% GST
- Normalisation rules to test:
  - Divide per-100 and per-1000 prices
  - Convert ₹/kg to ₹/pc via vendor weight or the formula
  - Strip GST from inclusive prices (÷1.05)
  - Add freight for ex-works quotes
  - Convert inches to mm (×25.4)
  - Outer→inner adjustment, flagged
- Plausible demo lead times are 7–21 days and validity 7–15 days, given the volatile 2026 kraft prices. These figures are **unverified**: no source found.

### Gaps
- I found no published standard B2B payment term, lead time or validity for Indian corrugated quotes, and no formal kraft-indexed PVC formula text. GeM and procurement-manual PVC chapters were found only as tables of contents.
