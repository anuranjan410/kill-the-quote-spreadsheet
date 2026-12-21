# Earn trust before you kill the spreadsheet

Research date: 21 Dec 2026. This report synthesises three research-note files (landscape and pain, trust and PM practice, corrugated packaging in India). Most claims rest on search-result snippets rather than fully fetched pages; those are marked "(snippet)" or "unverified" as in the notes. Where a number was not found, the report says so instead of estimating.

The central finding is that the gap Aerchain can own is the messy middle between "quotes received" and "defensible award". Optimisers (Keelvar, Coupa) need clean bid sheets, suite AI agents (Ariba Joule, GEP Qi) summarise bids already submitted in portals, and none of the sources found show extraction from PDFs, photos and email into a normalised grid with provenance. The take-home has to win on trust more than on automation. LLM self-reported confidence is poorly calibrated, Claude's citations cannot be combined with structured outputs, and Claude cannot cite images, so the trust model has to be built from checks the product can verify. For corrugated boxes in India, the main normalisation hazards are per-kg vs per-piece pricing, inner vs outer dimensions in inches vs mm, GST-inclusive vs GST-exclusive prices, and the GST cut from 12% to 5% on 22 Sep 2025. No credible published figure exists for hours spent on bid tabulation, so any time-saved claim has to be presented as an assumption.

## Executive summary

- **No hours-per-event stat exists.** McKinsey, Gartner, Hackett, Deloitte and Ardent publish no credible figure for time spent normalising quotes. The citable stats are indirect: CPOs spending 76% of their time on operational work (Deloitte 2021), workload up 8% in 2026 while headcount falls (Hackett), and tender evaluation time cut by two-thirds (McKinsey case, snippet).
- **Suites still end in Excel.** TotalEnergies added Archlet on top of SAP Ariba to remove "manual Excel-based analysis". Suite comparison views only handle bids submitted in the tool's structured format.
- **Ingestion is the open space.** None of the sources reviewed show Keelvar, Coupa, GEP, Zip, Fairmarkit, Globality, Arkestro, Levelpath or Pactum extracting unstructured vendor files into a normalised grid. That is absence of evidence, not proof they lack it.
- **Aerchain's vocabulary fits the feature.** "Specialized AI Agents", Evaluation Agent, Aera, Omnichannel Hub and "Forms to Conversations" all fit. Avoid quoting spend under management, because the website ($15B+) and the press ($45B) conflict.
- **Corrugated boxes are priced by weight.** Box weight is sheet area × (liner GSM + flute GSM × take-up factor) × about 1.03 wastage, multiplied by ₹/kg. Listings run about ₹29–60/kg (undated snippets).
- **Kraft prices were volatile in 2026.** Kraft rose ₹4–5/kg by Apr 2026 and 25–30% in under two months in UP by Sep 2026. A ₹4–5/kg kraft rise adds about 10–12% to box cost (ICCMA).
- **GST on HSN 481910/481920 fell from 12% to 5% effective 22 Sep 2025.** Kraft paper rose from 12% to 18% on the same date, creating an inverted duty structure.
- **Self-reported LLM confidence is overconfident.** It lacks the resolution needed for thresholds. Checkable signals work better: arithmetic, evidence match, cross-run agreement, schema validity.
- **Claude citations cannot be used with structured outputs**, which returns a 400 error. Claude also cannot cite images, so phone photos need a different provenance path and should go to review by default.
- **A strong take-home commits to one thesis and one metric.** It adds guardrails and a cut list, and shows a working prototype rather than describing one. Reviewers weigh the reasoning and the debrief over polish.

## 1. Bid tabs are still hand-built, and nobody has measured the hours

Today's workflow is easy to describe. In public-sector practice, a bid tabulation lines up every bid on one sheet, checks each for completeness, then ranks responsive bids by price ([Utah Purchasing](https://purchasing.utah.gov/wp-content/uploads/Bid-Tables-and-Pricing-Sheets.pdf), snippet). Cost-comparison templates line vendors up item by item so buyers compare full cost rather than headline price ([Spendflo](https://www.spendflo.com/template/cost-comparison-template)). Raw quotes are not directly comparable because vendors package pricing differently ([FitGap](https://us.fitgap.com/stack-guides/normalizing-vendor-pricing-across-bids-so-you-can-compare-apples-to-apples)), and some tools treat "financial and non-financial adjustments" as a separate normalisation step ([Felix](https://enterprise.help.felix.net/support/solutions/articles/35000206536)). Archlet, a vendor, argues that Excel bid analysis quality "depends heavily on the individual's ability" ([Archlet](https://archlet.io/blog/the-dilemma-with-excel-based-bid-analytics-in-strategic-sourcing)).

The strongest sign that suites do not solve this is that **TotalEnergies layered Archlet on SAP Ariba to eliminate "manual Excel-based analysis"** ([Archlet x TotalEnergies](https://archlet.io/news/webinar-with-totalenergies-how-to-leverage-bid-analytics-for-faster-and-better-sourcing-decisions)). Oracle Unifier and Workday Strategic Sourcing both have bid-comparison views, but they only work on bids submitted in their own structured format ([Oracle](https://docs.oracle.com/cd/F37375_01/English/User_Guides/proj_controls/10296600.htm); [Workday](https://doc.workday.com/admin-guide/en-us/spend-management/strategic-sourcing/events/event-analysis/eni1598047556192.html)).

On time spent, the honest answer is that **no credible figure was found** for hours per sourcing event spent on bid tabulation or normalisation. The available stats describe the broader squeeze. CPOs spent **76% of their time on operational or transactional work** in Deloitte's 2021 survey, which is older data seen via snippet ([Deloitte](https://www.deloitte.com/lu/en/services/consulting/research/global-cpo-survey.html)). In Deloitte's 2025 survey, digital leaders met or beat savings targets 96% of the time vs 80% for followers ([Deloitte 2025](https://www.deloitte.com/us/en/about/press-room/2025-chief-procurement-officer-survey)). Hackett projects **procurement workload up 8% in 2026** while headcount and budgets fall ([Hackett](https://www.thehackettgroup.com/insights/2026-procurement-key-issues-2601/); [BusinessWire](https://www.businesswire.com/news/home/20260317879383/en/The-Hackett-Group%C2%AE-Reports-Rapid-Progress-in-Procurement%E2%80%99s-AI-Agenda)). McKinsey reports an analytics platform that **cut tender evaluation time by two-thirds** ([McKinsey](https://mckinsey.com/capabilities/operations/our-insights/revolutionizing-procurement-leveraging-data-and-ai-for-strategic-advantage), snippet). It also reports up to a 90% cut in negotiation teams' time on analysis and emails, but that is negotiation prep, not bid normalisation ([McKinsey](https://www.mckinsey.com/capabilities/operations/our-insights/redefining-procurement-performance-in-the-era-of-agentic-ai), snippet).

Gartner's Dec 2026 survey says 34% of CPOs see very high AI value in productivity and speed vs 23% in cost ([Gartner](https://www.gartner.com/en/newsroom/press-releases/2026-12-01-gartner-survey-finds-cost-is-where-ai-delivers-the-least-value-for-chief-procurement-officers)). ISM warns that "a faster RFx draft does not shorten a sourcing cycle that still waits on approvals and supplier follow-ups" ([ISM](https://www.ismworld.org/supply-management-news-and-reports/news-publications/inside-supply-management-magazine/blog/2026/2026-11/beyond-hours-saved-what-procurement-ai-must-prove-in-2027/)). Taken together, these point the success metric at time from quote receipt to defensible award, not at drafting speed. The notes found no source on how often Indian vendors send quotes as photos, WhatsApp messages or email bodies. That remains an unverified hypothesis for discovery.

## 2. Optimisers assume clean bid sheets; nobody claims the messy inbox

**Aerchain positions itself as AI-native and agent-led.** The tagline is "Automate your Sourcing with Specialized AI Agents". Live agents are Intake, Sourcing, Vendor Onboarding, Evaluation, Negotiation and Invoice. The Intake Agent "auto-generates category-specific RFPs and evaluation criteria". The platform layers include Aera (the conversational assistant), a Knowledge Hub and an Omnichannel Hub, and the site uses the framing "Procurement is Moving from Forms to Conversations" ([aerchain.io](https://www.aerchain.io/)). Named customers are mostly Indian enterprises, including AB InBev, Reliance/Jio, Infosys, Manjushree and Cars24, and the self-reported metrics have no stated methodology ([aerchain.io](https://www.aerchain.io/)). The company raised a **$13M Series A in March 2026 led by Pavestone VC with IndiaMART** ([YourStory](https://yourstory.com/2026/03/tech-startup-aerchain-raises-series-a-round-led-by-pavestone-vc); [Entrackr](https://entrackr.com/news/enterprise-procurement-platform-aerchain-secures-13-mn-in-series-a-round-11225084)). Press coverage cites a "Spend Operating System" and $45B of spend, which conflicts with the website's $15B+ ([Inc42](https://inc42.com/?p=552406)). The notes found no public detail on how Aerchain's Evaluation Agent ingests quotes today.

The competitors fall into three groups.

| Group | Vendors | What they do on quotes | Evidence of unstructured-file extraction |
|---|---|---|---|
| Optimisation specialists | Keelvar, Coupa CSO, Archlet | Structured bid sheets, expressive bids, constraint-based scenarios | None found |
| Suite GenAI agents | SAP Ariba Joule Bid Analysis Agent (GA unverified), GEP Qi, Zip, Levelpath | Summarise and rank portal responses; Zip focuses on RFx creation | None found |
| Autonomous tail/negotiation | Fairmarkit, Globality, Arkestro, Pactum | Auto-RFQs, side-by-side scoring, AI negotiation, price prediction | None found |

The details behind the table are as follows. Keelvar "loads, configures, and structures even the most complex bid sheets in seconds" and claims to evaluate "billions of combinations" ([Keelvar](https://www.keelvar.com/sourcing-optimizer)). Coupa tests scenarios against capacity, tiered-discount and carbon-cap constraints, with manual override ([Coupa](https://www.coupa.com/sourcing)). SAP's planned Joule Bid Analysis Agent compares total cost, unit price, shipping and payment terms, but its general availability as of Dec 2026 is **unverified** ([SAP News](https://news.sap.com/2025/10/sap-connect-spend-management-procurement/)). GEP has a Response Summarization Agent and a separate Bid Optimization Agent ([GEP](https://gep.com/software/gep-quantum/gep-qi/sourcing)). Zip's sourcing agents cover research and RFx creation ([Zip](https://zip.com/products/sourcing)). Fairmarkit shows responses "side-by-side" with scoring ([Fairmarkit](https://fairmarkit.com/tail-spend)). Globality claims 10–20% savings per event ([Globality](https://globality.com/ai)). Levelpath reportedly "synthesizes supplier responses into ranked comparisons", but this comes from an aggregator and is unverified ([Rework](https://resources.rework.com/tools/ai-agents/best-ai-agents-for-procurement-2026)). Pactum says complex strategic RFx "remains buyer-led" ([rfp.wiki](https://www.rfp.wiki/vendors/pactum)). There are no independent benchmarks of extraction accuracy for any of these vendors.

## 3. Corrugated quotes hide five unit traps behind one description

**Spec.** A box spec is a set of fields: ply (3/5/7), GSM and BF for each layer, flute profile, style (usually RSC/FEFCO 0201) and **inner** L×W×H dimensions ([Wikipedia](https://en.wikipedia.com/wiki/Corrugated_box); [FEFCO Rec. 101](https://www.fefco.org/sites/default/files/documents/RECOMMENDATIONS__101.pdf), snippets). GeM tenders specify the GSM of each liner and flute separately, plus print and lamination ([ICAR GeM bid](https://www.icar-iirr.org/Tenders/2026/GeM-Bidding-9559713.pdf), snippet). The bursting factor is BF = burst strength × 1000 / GSM ([Testronix](https://www.testronixinstruments.com/blog/how-is-bursting-strength-measured)). Indian kraft is traded by GSM, BF and mill location, for example "Ludhiana 100 GSM 25 BF" ([Price-Watch](https://www.price-watch.ai/kraft-paper-prices/)). IndiaMART warns that changes in grade, size or rating can make two quotes look identical when the products differ ([IndiaMART](https://m.indiamart.com/papercentre-ghaziabad), snippet). The notes could not verify IS 2771 or any Indian source linking ply to typical burst values.

**Pricing.** Box makers cost by weight. One Indian quotation calculator uses these formulas ([ProPac Tools](https://propactools.blogspot.com/2026/01/corrugated-box-quotation-generator.html)):

- Sheet length = 2(L+W) + 60 mm
- Deckle = W + H + 30 mm
- Total GSM = Σ liner GSM + Σ (flute GSM × take-up factor), with take-up factors A 1.55, B 1.35, C 1.45, E 1.30, F 1.25
- Weight = area × total GSM / 1000 × 1.03

These take-up factors fall within FEFCO's ranges ([FEFCO](https://www.fefco.org/node/1588), snippet). They come from one blog calculator, not a standard. The notes' own worked example, which is a calculation and not a sourced figure, gives about 0.438 kg for a 3-ply B-flute 400×300×300 mm box at 150/120/150 GSM, or about ₹19.7 ex-GST at ₹45/kg. Indicative premiums: going from 3-ply to 5-ply adds 35–55% per unit, 1-colour print adds ₹2–5 per box, and per-box price falls 30–40% from 50–100 units to 500–1,000 units ([Parul Packaging](https://www.parulpackaging.com/blogs/news/corrugated-box-price-india-bulk-rate-guide)).

**Price ranges.** Kraft (18 BF, about 120 GSM) lists at **₹31–33/kg** in undated marketplace snippets ([IndiaMART](https://m.indiamart.com/impcat/brown-paper.html)). Kraft basic price was about ₹31/kg in Apr 2025 ([Pulp & Paper Times](https://thepulpandpapertimes.com/news/kraft-paper-demand-2318), snippet). It rose **₹4–5/kg by Apr 2026**, which ICCMA says adds **10–12% to box cost**, with conversion inputs adding another 4–5% ([Pulp & Paper Times](https://thepulpandpapertimes.com/news/paper-prices-push-corrugated-packaging-costs-up-by-1012-while-global-logistics-iccma-2465)). By Sep 2026, kraft was up **25–30% in under two months** in UP, and mill credit had shrunk from 30–60 days to about 7 days ([KNN India](https://knnindia.co.in/news/newsdetails/msme/kraft-paper-price-hikes-put-30000-corrugated-packaging-msmes-under-financial-pressure)). Finished box listings run about **₹29–60/kg**, for example 5-ply ₹40/kg and 3-ply ₹45/kg ([Econovus](https://m.indiamart.com/econovuspackaging/); [Mansadevi](https://m.indiamart.com/mansadevienterprises); [Reha](https://m.indiamart.com/rehapackagingindustries/), snippets). Parul's GST-inclusive prices as of 18 Dec 2026 include a 3-ply 12×12×12 in box at ₹49.87 for 100 units and ₹43.75 for 1,000 ([Parul](https://www.parulpackaging.com/blogs/news/corrugated-box-price-india-bulk-rate-guide)). The notes found no verified, dated series of absolute ₹/kg prices for 2024–2026.

**GST.** Corrugated cartons, boxes and cases moved from **12% to 5% effective 22 Sep 2025**, and uncoated kraft moved from 12% to 18% ([PrintWeek](https://www.printweek.in/news/some-paper-products-get-gst-relief-others-see-a-rise-60948)). Secondary sources put this under Schedule I entry 322, covering 481910 and 481920, via Notification 9/2025-CT(R) dated 17 Sep 2025 ([TaxGuru](https://taxguru.in/?p=1101026); [Maharashtra copy](https://www.mahagst.gov.in/public/uploads/mvatservices/1770972247MGST%20Rate%20Noti.%209%20of%202025%20dt.17.09.2025%20(1).pdf), snippets). Paper bags (481940) stay at 18%. The rate follows the time of supply ([CAclubindia](https://www.caclubindia.com/forum/gst-new-rate-wef-22-09-2025-614192.asp), snippet). Amendment 19/2025 (31 Dec 2025) was not checked for 4819 changes, and the official CBIC gazette text was not read.

**Commercial terms.** Typical terms are ex-works prices, GST extra, freight included only on full-vehicle loads, and validity until a printed date ([Stronghold](https://strongholdpackaging.odoo.com/terms), snippet; page 404). PSU tenders evaluate on landed cost, FOR destination including taxes ([BHEL](https://tenders.bhel.com/sites/default/files/COMBINED_COMML_0588_EHA_UKAI-2023-08-10-11%3A51%3A32.pdf), snippet). GeM tenders add a ±50% quantity option ([ICAR](https://www.icar-iirr.org/Tenders/2026/GeM-Bidding-9559713.pdf)). Price revisions in 2026 were accepted informally as force majeure rather than through a formal price-variation formula ([Pulp & Paper Times](https://thepulpandpapertimes.com/news/paper-prices-push-corrugated-packaging-costs-up-by-1012-while-global-logistics-iccma-2465)). No source was found for standard payment terms, lead times or validity periods, so the demo values of 7–21 day lead times and 7–15 day validity are **unverified**.

## 4. Trust comes from checks and evidence, not from the model's self-rating

**HITL.** The big IDP vendors follow the same pattern: per-field scores, per-field thresholds, and review triggered by low confidence, a missing key field, or random sampling. AWS A2I names these conditions `ImportantFormKeyConfidenceCheck`, `MissingImportantFormKey` and `Sampling`, but **A2I is closed to new customers** ([AWS](https://docs.aws.amazon.com/sagemaker/latest/dg/a2i-human-fallback-conditions-json-schema.html)). Google Document AI HITL supported per-field thresholds and carries a deprecation notice for 16 Jan 2025 (from the search summary) ([Google](https://docs.cloud.google.com/document-ai/docs/hitl?authuser=0)). Azure advises combining field confidence with OCR word confidence into a composite score, checking tables top-down from table to row to cell, and aiming for "close to 100%" plus human review on financial records ([Microsoft Learn](https://learn.microsoft.com/en-us/azure/ai-services/document-intelligence/concept/accuracy-confidence)). Hyperscience starts from the other end: set a target accuracy and accept the automation rate it produces. Their example is that 99.5% accuracy "may lead to 75% automation" ([Hyperscience](https://help.hyperscience.ai/v42/docs/transcription-accuracy-and-automation)). No vendor recommends a specific default threshold.

**Calibration.** LLMs that verbalise confidence "tend to be overconfident", and the best methods reach only about 0.52–0.61 AUROC ([Xiong et al., ICLR 2024](https://arxiv.org/abs/2306.13063)). Prompted confidence can look calibrated "yet lack the resolution needed for thresholding" ([arXiv 2611.33394](https://arxiv.org/abs/2611.33394)). Better signals are agreement across samples ([BSDetector](https://arxiv.org/pdf/2308.16175v2); [RELIC](https://arxiv.org/pdf/2311.16842)) and arithmetic consistency rules such as net + tax + roundoff = gross ([arXiv 2510.15727](https://arxiv.org/html/2510.15727v1)).

**Provenance with Claude.** Citations return exact spans: page ranges for PDFs, character ranges for text, and block indices for custom content. The pointers are "guaranteed to contain valid pointers", and `cited_text` costs no output tokens ([Claude Citations](https://platform.claude.com/docs/en/build-with-claude/citations)). There are two hard limits. **Citations combined with `output_config.format` return a 400 error**, and **"Claude can't cite images"**, which rules out scanned PDFs and photos ([Citations](https://platform.claude.com/docs/en/build-with-claude/citations)). Anthropic's documented workaround is to ask for one `field: value` line per field, each with a citation, and parse the lines in code. Structured outputs separately guarantee schema-valid JSON ([Structured outputs](https://platform.claude.com/docs/en/build-with-claude/structured-outputs)). For vision, Anthropic warns that Claude may hallucinate on "low-quality, rotated, or very small images", and that coordinates are approximate and relative to the resized image ([Vision](https://platform.claude.com/docs/en/build-with-claude/vision); [Vision coordinates](https://platform.claude.com/docs/en/build-with-claude/vision-coordinates)). Neither cell-level citation quality in PDF tables nor bounding-box accuracy on angled photos was tested.

**Evaluation.** Score at field level: exact match for identifiers ([DocParser](https://arxiv.org/pdf/2304.12484), snippet), tolerance match for money ([arXiv 2510.15727](https://arxiv.org/html/2510.15727v1)), and Hungarian matching for line items ([arXiv 2605.22413](https://arxiv.org/pdf/2605.22413), snippet). Add a business KPI, the **false auto-approval rate** ([arXiv 2510.15727](https://arxiv.org/html/2510.15727v1)). Anthropic advises evals that mirror the real distribution and include edge cases, run over several trials because outputs vary ([Claude docs](https://platform.claude.com/docs/en/test-and-evaluate/develop-tests); [Anthropic Engineering](https://anthropic.com/engineering/demystifying-evals-for-ai-agents)). No industry-standard currency tolerance and no public RFQ golden dataset were found, so a ±₹1 / ±0.5% tolerance and a 10–15 document set are assumptions to state openly.

## 5. Award optimisation earns its keep by pricing each constraint

Expressive bidding lets suppliers submit bundles, conditional discounts and alternatives. The buyer then states business rules as constraints, and a mixed-integer solver finds the best award for each scenario. The canonical evidence is P&G: **more than $3B sourced through CombineNet, with $294.8M (9.6%) recommended savings** ([Sandholm et al., Interfaces 2006](https://ideas.repec.org/a/inm/orinte/v36y2006i1p55-68.html)). Sandholm reports **$4.4B hard savings** across expressive-commerce events ([AI Magazine 2007](https://jmvidal.cse.sc.edu/lib/sandholm07a.html)). Lane-based transportation procurement is the classic setting ([Caplice & Sheffi](https://caplice.mit.edu/wp-content/uploads/2019/08/Paper-12-Caplice-and-Sheffi-2006.pdf)).

Keelvar's constraints include supplier caps, regional continuity and capacity limits, with what-if scenarios compared in seconds ([Keelvar Knowledge Hub](https://www.keelvar.com/knowledge-hub/sourcing-optimization)). Coupa adds tiered discounts, carbon caps and partial manual override ([Coupa](https://www.coupa.com/sourcing)). Coupa's own CEO said in 2017 that optimisation matters "only to the largest" customers ([GlobeNewswire](https://www.globenewswire.com/news-release/2017/05/10/981811/0/en/Coupa-Acquires-Trade-Extensions-to-Broaden-Cloud-Platform-for-Business-Spend.html?culture=en-us)). That supports a lighter MVP: a few hard constraints plus override, rather than full combinatorial search over 30 lines and 5 vendors. Incumbency and qualification constraints are standard in practice but were **not verified** on a primary vendor page. Showing the cost of each constraint as a rupee delta against the unconstrained optimum is how a buyer can defend the award.

## 6. Take-homes are judged on reasoning, and the prototype is the argument

Coaching sources agree. Commit to one idea with a falsifiable hypothesis. Anchor on one success metric with guardrails, which Aced calls "the most-skipped piece". Fit the work to the company rather than swapping its name into a generic plan. Answer "if you shipped this tomorrow, what would you change?" in the document itself ([Aced](https://www.aced.io/blog/ace-the-pm-take-home-assignment)). Most take-homes end in a live Q&A where "interviewers get the strongest signal" ([Exponent](https://www.tryexponent.com/courses/pm/take-home/take-home-assignments), snippet). RocketBlocks recommends framing the problem, bringing the solution to life with wireframes or one decisive chart, and naming gaps rather than hiding them ([RocketBlocks](https://www.rocketblocks.me/blog/pm-interview-homework-assignment.php)). Aakash Gupta warns "you can't just send in the ChatGPT response". His scorecard covers user insight, data, business sense, writing clarity and structured thinking, and he names prototypes and impact sizing as standouts ([Product Growth](https://www.news.aakashg.com/p/the-ultimate-guide-interview-homework), partly paywalled). No sourced guidance was found on demo video length. The 3–5 minute figure is an assumption, and Lenny's and Reforge's material was not readable.

## Implications for our product

**Field status comes from checks, not from what the model says about itself.** Each extracted field gets one of three states, Verified, Needs review or Missing, with a reason shown. A field is Verified only if all of these hold: schema valid, the cited span contains the value, the arithmetic reconciles (qty × unit ≈ line total, Σ lines + GST + freight ≈ grand total, GST % × base ≈ GST amount), and the value passes cross-vendor sanity checks, such as flagging a unit price above 3× the median (the threshold is an assumption). Run a second extraction on money fields for photos and scans only, to keep cost down. Never show Claude's self-rated confidence as a percentage.

**The citations-vs-structured-outputs constraint shapes the pipeline.** Use Anthropic's documented line-per-field citation prompt, then parse and validate it against a schema in code. Alternatively, run a structured-output pass and a separate citation pass and reconcile them (untested). Convert XLSX, DOCX and email into custom-content blocks, one per row or cell, so citations land on a specific cell. Every comparison cell should open its evidence.

**Photos get deskewed and reviewed by default.** Claude cannot cite images and warns about rotated inputs. Deskew and rotate first, show an image crop or approximate box next to each value, and mark every money field from a photo "Needs review" until a human confirms it. Apply stricter thresholds to photo inputs than to scanned PDFs, to scanned PDFs than to digital PDFs, and to digital PDFs than to XLSX.

**Unit normalisation follows explicit, logged rules:**

- Divide per-100 and per-1000 prices down to per piece.
- Convert ₹/kg to ₹/piece using the vendor's stated box weight, or the ProPac formula marked "estimated".
- Strip GST from inclusive prices (÷1.05 on or after 22 Sep 2025).
- Add freight to ex-works quotes for a landed-cost comparison.
- Convert inches to mm (×25.4).
- Store an inner/outer dimension flag and highlight outer dimensions.
- Store the spec as fields (ply, flute, GSM and BF per layer, style, inner dimensions, print), so a spec mismatch shows up instead of hiding behind identical prices.

**Apply GST at 5% from 22 Sep 2025.** For HSN 481910/481920, use 5% for any quote dated on or after 22 Sep 2025, and flag 12% or 18% as stale or incorrect. Use 12% only for earlier time of supply. Keep the reasoning in the audit trail, and note that amendment 19/2025 was not checked.

**Award constraints stay few and their cost is shown.** Support maximum number of suppliers, per-supplier capacity, qualification exclusion, an incumbency premium cap and split rules (e.g. 70/30), plus manual override with a required reason. Display each constraint's ₹ cost against the unconstrained optimum, and save the scenario, constraints, deltas and rationale as the award record. Also flag validity dates that have expired and kraft-linked price-variation clauses, given the 2026 kraft volatility.

**Metrics and how they are framed.** The north star is time from quote receipt to defensible award, with a false auto-accept rate of about 0 on money fields as the trust guardrail, plus review rate and cost per quote. Present any hours-saved number as a discovery hypothesis, and position the feature as Aerchain's Evaluation Agent fed by the Omnichannel Hub.

## Sources

- aerchain.io — https://www.aerchain.io/
- YourStory (Aerchain Series A) — https://yourstory.com/2026/03/tech-startup-aerchain-raises-series-a-round-led-by-pavestone-vc
- Entrackr — https://entrackr.com/news/enterprise-procurement-platform-aerchain-secures-13-mn-in-series-a-round-11225084
- Inc42 — https://inc42.com/?p=552406
- Utah Purchasing — https://purchasing.utah.gov/wp-content/uploads/Bid-Tables-and-Pricing-Sheets.pdf
- Spendflo — https://www.spendflo.com/template/cost-comparison-template
- FitGap — https://us.fitgap.com/stack-guides/normalizing-vendor-pricing-across-bids-so-you-can-compare-apples-to-apples
- Felix — https://enterprise.help.felix.net/support/solutions/articles/35000206536
- Archlet blog — https://archlet.io/blog/the-dilemma-with-excel-based-bid-analytics-in-strategic-sourcing
- Archlet x TotalEnergies — https://archlet.io/news/webinar-with-totalenergies-how-to-leverage-bid-analytics-for-faster-and-better-sourcing-decisions
- Oracle Unifier — https://docs.oracle.com/cd/F37375_01/English/User_Guides/proj_controls/10296600.htm
- Workday — https://doc.workday.com/admin-guide/en-us/spend-management/strategic-sourcing/events/event-analysis/eni1598047556192.html
- Deloitte CPO 2021 — https://www.deloitte.com/lu/en/services/consulting/research/global-cpo-survey.html
- Deloitte CPO 2025 — https://www.deloitte.com/us/en/about/press-room/2025-chief-procurement-officer-survey
- Hackett 2026 — https://www.thehackettgroup.com/insights/2026-procurement-key-issues-2601/
- BusinessWire (Hackett) — https://www.businesswire.com/news/home/20260317879383/en/The-Hackett-Group%C2%AE-Reports-Rapid-Progress-in-Procurement%E2%80%99s-AI-Agenda
- McKinsey, Revolutionizing procurement — https://mckinsey.com/capabilities/operations/our-insights/revolutionizing-procurement-leveraging-data-and-ai-for-strategic-advantage
- McKinsey, agentic AI — https://www.mckinsey.com/capabilities/operations/our-insights/redefining-procurement-performance-in-the-era-of-agentic-ai
- Gartner Dec 2026 — https://www.gartner.com/en/newsroom/press-releases/2026-12-01-gartner-survey-finds-cost-is-where-ai-delivers-the-least-value-for-chief-procurement-officers
- ISM — https://www.ismworld.org/supply-management-news-and-reports/news-publications/inside-supply-management-magazine/blog/2026/2026-11/beyond-hours-saved-what-procurement-ai-must-prove-in-2027/
- Keelvar Sourcing Optimizer — https://www.keelvar.com/sourcing-optimizer
- Keelvar Knowledge Hub — https://www.keelvar.com/knowledge-hub/sourcing-optimization
- Coupa Sourcing — https://www.coupa.com/sourcing
- Coupa/Trade Extensions — https://www.globenewswire.com/news-release/2017/05/10/981811/0/en/Coupa-Acquires-Trade-Extensions-to-Broaden-Cloud-Platform-for-Business-Spend.html?culture=en-us
- SAP News (Joule) — https://news.sap.com/2025/10/sap-connect-spend-management-procurement/
- GEP Qi — https://gep.com/software/gep-quantum/gep-qi/sourcing
- Zip Sourcing — https://zip.com/products/sourcing
- Fairmarkit — https://fairmarkit.com/tail-spend
- Globality — https://globality.com/ai
- Rework (Levelpath) — https://resources.rework.com/tools/ai-agents/best-ai-agents-for-procurement-2026
- rfp.wiki (Pactum) — https://www.rfp.wiki/vendors/pactum
- Sandholm et al. 2006 — https://ideas.repec.org/a/inm/orinte/v36y2006i1p55-68.html
- Sandholm 2007 — https://jmvidal.cse.sc.edu/lib/sandholm07a.html
- Caplice & Sheffi — https://caplice.mit.edu/wp-content/uploads/2019/08/Paper-12-Caplice-and-Sheffi-2006.pdf
- Wikipedia, corrugated box — https://en.wikipedia.com/wiki/Corrugated_box
- FEFCO Rec. 101 — https://www.fefco.org/sites/default/files/documents/RECOMMENDATIONS__101.pdf
- FEFCO take-up — https://www.fefco.org/node/1588
- ICAR GeM bid — https://www.icar-iirr.org/Tenders/2026/GeM-Bidding-9559713.pdf
- Testronix — https://www.testronixinstruments.com/blog/how-is-bursting-strength-measured
- Price-Watch — https://www.price-watch.ai/kraft-paper-prices/
- ProPac quotation generator — https://propactools.blogspot.com/2026/01/corrugated-box-quotation-generator.html
- Parul Packaging — https://www.parulpackaging.com/blogs/news/corrugated-box-price-india-bulk-rate-guide
- IndiaMART kraft — https://m.indiamart.com/impcat/brown-paper.html
- IndiaMART Papercentre — https://m.indiamart.com/papercentre-ghaziabad
- IndiaMART Econovus — https://m.indiamart.com/econovuspackaging/
- IndiaMART Mansadevi — https://m.indiamart.com/mansadevienterprises
- IndiaMART Reha — https://m.indiamart.com/rehapackagingindustries/
- Pulp & Paper Times (ICCMA) — https://thepulpandpapertimes.com/news/paper-prices-push-corrugated-packaging-costs-up-by-1012-while-global-logistics-iccma-2465
- Pulp & Paper Times (kraft demand) — https://thepulpandpapertimes.com/news/kraft-paper-demand-2318
- KNN India — https://knnindia.co.in/news/newsdetails/msme/kraft-paper-price-hikes-put-30000-corrugated-packaging-msmes-under-financial-pressure
- PrintWeek GST — https://www.printweek.in/news/some-paper-products-get-gst-relief-others-see-a-rise-60948
- TaxGuru — https://taxguru.in/?p=1101026
- Maharashtra Notification 9/2025 — https://www.mahagst.gov.in/public/uploads/mvatservices/1770972247MGST%20Rate%20Noti.%209%20of%202025%20dt.17.09.2025%20(1).pdf
- CAclubindia — https://www.caclubindia.com/forum/gst-new-rate-wef-22-09-2025-614192.asp
- Stronghold Packaging terms — https://strongholdpackaging.odoo.com/terms
- BHEL tender — https://tenders.bhel.com/sites/default/files/COMBINED_COMML_0588_EHA_UKAI-2023-08-10-11%3A51%3A32.pdf
- AWS A2I — https://docs.aws.amazon.com/sagemaker/latest/dg/a2i-human-fallback-conditions-json-schema.html
- Google Document AI HITL — https://docs.cloud.google.com/document-ai/docs/hitl?authuser=0
- Microsoft Learn, accuracy & confidence — https://learn.microsoft.com/en-us/azure/ai-services/document-intelligence/concept/accuracy-confidence
- Hyperscience — https://help.hyperscience.ai/v42/docs/transcription-accuracy-and-automation
- Xiong et al. — https://arxiv.org/abs/2306.13063
- arXiv 2611.33394 — https://arxiv.org/abs/2611.33394
- BSDetector — https://arxiv.org/pdf/2308.16175v2
- RELIC — https://arxiv.org/pdf/2311.16842
- Invoice IE (arXiv 2510.15727) — https://arxiv.org/html/2510.15727v1
- DocParser — https://arxiv.org/pdf/2304.12484
- Receipt benchmark — https://arxiv.org/pdf/2605.22413
- Claude Citations — https://platform.claude.com/docs/en/build-with-claude/citations
- Claude Structured outputs — https://platform.claude.com/docs/en/build-with-claude/structured-outputs
- Claude Vision — https://platform.claude.com/docs/en/build-with-claude/vision
- Claude Vision coordinates — https://platform.claude.com/docs/en/build-with-claude/vision-coordinates
- Claude develop tests — https://platform.claude.com/docs/en/test-and-evaluate/develop-tests
- Anthropic, Demystifying evals — https://anthropic.com/engineering/demystifying-evals-for-ai-agents
- Aced — https://www.aced.io/blog/ace-the-pm-take-home-assignment
- Exponent — https://www.tryexponent.com/courses/pm/take-home/take-home-assignments
- RocketBlocks — https://www.rocketblocks.me/blog/pm-interview-homework-assignment.php
- Product Growth (Aakash Gupta) — https://www.news.aakashg.com/p/the-ultimate-guide-interview-homework
