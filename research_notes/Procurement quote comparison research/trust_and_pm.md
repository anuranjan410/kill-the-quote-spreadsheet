# Trustworthy AI document extraction + PM take-home best practice

Context: notes for a PM take-home in which Claude pulls vendor quotes out of Excel, PDF, Word, angled phone photos and free-text email and turns them into one normalised comparison. A buyer with ₹4 crore at stake has to trust it. Researched 2026-12-21. Firecrawl was not available, so all sources came through WebSearch/WebFetch. Where a page could not be read, the item is marked **unverified** or listed under Gaps.

## 1. Human-in-the-loop (HITL) review patterns: thresholds, queues, exceptions

### Takeaway
The big IDP vendors use the same pattern. Each field gets a score, each field gets its own threshold, and anything below the threshold, any missing key field and a random audit sample go to a human queue. Hyperscience goes further: you set a *target accuracy* and accept whatever automation rate that gives you. Both of the hyperscaler HITL products are now closed to new customers or deprecated, so a new build has to make its own review queue.

### Cited Findings
- AWS A2I for Textract `AnalyzeDocument` supports three activation `ConditionType`s: `ImportantFormKeyConfidenceCheck`, `MissingImportantFormKey` and `Sampling`. Conditions can be combined with `And`/`Or`, nested up to two levels, and any condition that evaluates true creates a human loop. — [AWS A2I activation-conditions schema](https://docs.aws.amazon.com/sagemaker/latest/dg/a2i-human-fallback-conditions-json-schema.html)
- "Amazon SageMaker A2I is no longer open to new customers… we do not plan to introduce new features." — [AWS A2I docs](https://docs.aws.amazon.com/sagemaker/latest/dg/a2i-human-fallback-conditions-json-schema.html)
- **Unverified:** the exact parameters of those conditions (confidence ranges per form key, sampling percentage). The Textract A2I page (https://docs.aws.amazon.com/textract/latest/dg/a2i-textract.html) did not render. The fetch tool's description of the parameters came from general knowledge, not the page.
- Google Document AI HITL: each field gets a confidence score from 0 to 100. Thresholds can be set per field or per document. If any field falls below the threshold, the document goes to review, and a 100% threshold sends everything. Reviewers come from "labeler pools", and the console highlights fields below the threshold. — [Google Document AI HITL concepts](https://docs.cloud.google.com/document-ai/docs/hitl/concepts?hl=en), [HITL overview](https://docs.cloud.google.com/document-ai/docs/hitl?authuser=0)
- Google's pages carry a deprecation notice saying HITL "will no longer be available on Google Cloud after January 16, 2025". Some pages still describe the workflow, so the notice and the docs disagree. (This comes from the search summary; I did not fetch and quote the deprecation page.) — [Google HITL overview](https://docs.cloud.google.com/document-ai/docs/hitl?authuser=0)
- Azure Document Intelligence: field confidence is "an estimated probability between 0 and 1 that the prediction is correct… 0.95 (95%) indicates that the prediction is likely correct 19 out of 20 times. For scenarios where accuracy is critical, confidence can be used to determine whether to automatically accept the prediction or flag it for human review." — [Microsoft Learn: accuracy & confidence](https://learn.microsoft.com/en-us/azure/ai-services/document-intelligence/concept/accuracy-confidence)
- Azure: OCR (read) confidence and key/value extraction confidence are separate signals and "you should check both". For a field you should "generate a composite confidence score" from field confidence plus the underlying OCR word confidence. Low read confidence means improving input quality. — [Microsoft Learn](https://learn.microsoft.com/en-us/azure/ai-services/document-intelligence/concept/accuracy-confidence)
- Azure: for custom models, target an estimated accuracy of 80% or more. "For more sensitive cases, like financial or medical records, we recommend a score of close to 100%… You can also add a human review stage." Table confidence is given at table, row and cell level, and Microsoft recommends checking it top-down (table, then row, then cell). Merged and split cells should be expected to score lower. — [Microsoft Learn](https://learn.microsoft.com/en-us/azure/ai-services/document-intelligence/concept/accuracy-confidence)
- Hyperscience: you set a *target accuracy* per flow, field or table column, and the system "auto-thresholds" confidence to hit it. Automation is "the proportion of data where the machine is confident enough to make a prediction without human supervision." Their example: "Let's say you require 99.5% accuracy. This accuracy target may lead to 75% automation." — [Hyperscience docs v42](https://help.hyperscience.ai/v42/docs/transcription-accuracy-and-automation)
- Hyperscience: a higher accuracy target sends more fields to people. A target of 99% "does not always guarantee" 99% accuracy. Machine confidence "is different from accuracy and probability". Another doc version says automation can rise to 94% at the same accuracy once the system learns from QA. (Search-summary quotes; the 94% figure was not re-verified on the fetched page.) — [Hyperscience v41](https://help.hyperscience.ai/v41/docs/transcription-accuracy-and-automation), [v39](https://help.hyperscience.ai/docs/v39-transcription-accuracy-and-automation)
- Third-party tutorial example: a threshold of 0.8 with low-confidence documents routed to a queue. This is not an official source. — [oneuptime blog](https://oneuptime.com/blog/post/2026-02-17-how-to-set-up-human-review-for-document-ai-processing-results/view)
- Instabase: no source found (see Gaps).

### Inferences
- For a ₹4 crore decision, the honest way to frame it is Hyperscience's: choose a target accuracy for the money fields (unit price, quantity, total, GST, currency, delivery terms) and accept less automation. Calling the product "fully automated" would undercut trust.
- There are three review triggers to copy: (1) a key field is low-confidence or fails a check, (2) a required field is missing, which works like `MissingImportantFormKey`, and (3) random sampling of auto-accepted rows to catch errors the model is confident about.
- Because A2I and Google HITL are closed or deprecated, the take-home's own review queue is a legitimate product surface and not reinvention. That is a point worth making in the decision note.
- Thresholds should differ by field and by source. An angled phone photo should get a stricter bar than a native XLSX. This follows Azure's advice to treat OCR quality as its own signal.

### Gaps
- No primary Instabase documentation on confidence and review was retrieved.
- I found no official vendor recommendation for a *specific* default threshold value. All vendors say to calibrate on your own data.
- The Textract-specific A2I parameter page could not be read.

## 2. Provenance and evidence linking (Claude citations, PDF/vision, structured outputs)

### Takeaway
Claude's citations API gives exact cited spans: page ranges for PDFs, character ranges for text, block indices for custom content. The pointers are guaranteed valid, and `cited_text` is free. However, citations **cannot be combined with structured outputs**, which returns a 400 error, and Claude **cannot cite images**. That includes scanned PDFs and phone photos, so photo-derived values need a different provenance mechanism.

### Cited Findings
- Citations work on PDFs, plain text and "custom content" documents. Set `citations.enabled=true` on every document, and a request cannot mix cited and uncited documents. "Claude can cite text but not images." — [Claude docs: Citations](https://platform.claude.com/docs/en/build-with-claude/citations)
- Location formats: PDF gives a page range (1-indexed, exclusive end), plain text gives character indices (0-indexed, exclusive end), and custom content gives content-block indices. PDFs and plain text are chunked into sentences, and custom content is not chunked further. — [Citations](https://platform.claude.com/docs/en/build-with-claude/citations)
- "Citations are guaranteed to contain valid pointers to the provided documents." `cited_text` does not count toward output tokens, nor toward input tokens when passed back in later turns. Enabling citations slightly increases input tokens. — [Citations](https://platform.claude.com/docs/en/build-with-claude/citations)
- "Claude can't cite images, so it can't cite a PDF that is a scan of a document and has no extractable text." — [Citations](https://platform.claude.com/docs/en/build-with-claude/citations)
- **Incompatibility:** if citations are enabled and `output_config.format` is set, "the API returns a 400 error". The workaround Anthropic documents is to ask for one line per field (`field: value`) with a citation on each and parse the lines in your own code. Avoid prompts like "Return only a JSON object", because the response "might contain few or no citations." — [Citations: Get structured data with citations](https://platform.claude.com/docs/en/build-with-claude/citations); [Structured outputs](https://platform.claude.com/docs/en/build-with-claude/structured-outputs)
- Structured outputs (`output_config.format`, type `json_schema`) guarantee schema-valid JSON, with typed and required fields. Caveats: parse only when `stop_reason` is `end_turn`, enum casing may differ, the first request is slower because the grammar compiles, prefill is not allowed, and changing the schema invalidates the prompt cache. The feature is available on all current models. — [Claude docs: Structured outputs](https://platform.claude.com/docs/en/build-with-claude/structured-outputs)
- PDF support: each page is converted to an image *and* its text is extracted and supplied alongside. A request can hold up to 600 pages (100 when the context window is under 1M tokens) and 128 MB on the first-party API. Each page costs about 1,500–3,000 text tokens plus at most 1,568 visual tokens. — [Claude docs: PDF support](https://platform.claude.com/docs/en/build-with-claude/pdf-support)
- Vision limits: images can be at most 8000×8000 px and are downscaled to fit a resolution tier. "Claude might hallucinate or make mistakes when interpreting low-quality, rotated, or very small images under 200 pixels." Coordinate and localisation outputs "are approximate… verify outputs before relying on them." Bounding boxes are returned in pixels relative to the *resized* image. — [Claude docs: Vision](https://platform.claude.com/docs/en/build-with-claude/vision), [Vision coordinates](https://platform.claude.com/docs/en/build-with-claude/vision-coordinates)

### Inferences
- A workable design has two passes. Pass A uses structured outputs to produce the normalised schema. Pass B uses citations over the same document to get evidence for each field, or uses the documented line-per-field citation prompt as the only pass and validates the parsed result against the schema in code. This is a design inference and has not been tested.
- For XLSX, DOCX and email, convert to text or custom-content blocks (one block per cell, row or paragraph) so citations point at a specific row or cell. Custom content is not re-chunked, so block granularity is under your control.
- For angled phone photos, citations are not available. Deskew and rotate first, because Claude's own docs name rotation as an error source. Then show the image crop or Claude's approximate bounding box next to the value, label it "needs confirmation", and route these values to review by default.
- In the UI, each cell in the comparison should open its source evidence (page and quote, or image region). That is the feature that makes the comparison trustworthy rather than just plausible.

### Gaps
- Whether Claude bounding boxes on angled phone photos are accurate enough for click-to-highlight was not benchmarked. Anthropic calls them "approximate".
- I did not check whether citations cover table cells inside PDFs at cell level. They are sentence-chunked, so tables may chunk poorly. Untested.

## 3. Are LLM self-reported confidence scores calibrated? Alternatives

### Takeaway
No. Verbalised confidence ("I'm 95% sure") is consistently overconfident and has little resolution for setting a threshold. More reliable signals are agreement across several samples or extractors, deterministic checks (arithmetic, cross-field, schema, units), and evidence checks (does the cited text contain the value?).

### Cited Findings
- Xiong et al. (ICLR 2024): when LLMs verbalise confidence they "tend to be overconfident". Human-inspired prompts, consistency across sampled responses and better aggregation all help. White-box methods do better, but only narrowly ("0.522 to 0.605 in AUROC"). No single technique wins, and all of them struggle on tasks needing professional knowledge. — [arXiv 2306.13063](https://arxiv.org/abs/2306.13063)
- Overconfidence appears at every model size, and most calibration gains "come from the increase in accuracy and not the decrease in overconfidence." — [On Verbalized Confidence Scores for LLMs, arXiv 2412.14737](https://arxiv.org/pdf/2412.14737) (via search summary; not fetched)
- RLHF reward models favour high-confidence responses whatever their quality, which is one cause of the overconfidence. — [Taming Overconfidence in LLMs, arXiv 2410.09724](https://arxiv.org/pdf/2410.09724) (search summary)
- There is an "ownership bias": models are more overconfident about their own answers. Presenting the answer as user input when asking for confidence reduces overconfidence. — [arXiv 2606.03437](https://arxiv.org/pdf/2606.03437) (search summary)
- Gated-automation paper (Nov 2026): prompted confidence can look "well calibrated yet lack the resolution needed for thresholding". A trained linear head on hidden states did best, but that needs model internals, which a closed API like Claude does not expose. Text-only metamodels were weaker. — [arXiv 2611.33394](https://arxiv.org/abs/2611.33394)
- Sampling for consistency: run the extraction several times, label disagreements as "unknown / low-confidence / inconsistent", and check semantic equivalence before counting a difference as disagreement. — [UMD CMSC398z course note](https://www.cs.umd.edu/class/fall2025/cmsc398z/weeks/week05/correct-extraction.html)
- BSDetector estimates confidence from sampled answers and supports routing: "ask a human for an alternative response when the confidence score is low". Picking the highest-confidence sample also raises accuracy. — [arXiv 2308.16175](https://arxiv.org/pdf/2308.16175v2)
- RELIC (CHI '24): the share of independent samples that support a response indicates confidence. — [arXiv 2311.16842](https://arxiv.org/pdf/2311.16842)
- Arithmetic and consistency checks in invoice IE: example rule "net amount + tax amount + roundoff amount = gross amount". Failures come from "misalignment between line item totals and invoice summaries". Reported pass rates were 93% for LlamaExtractor and 80% for Docling. — [arXiv 2510.15727](https://arxiv.org/html/2510.15727v1)
- Hyperscience: "machine confidence is different from accuracy and probability." — [Hyperscience docs](https://help.hyperscience.ai/v41/docs/transcription-accuracy-and-automation)

### Inferences
- Do not show Claude's self-rated confidence as a percentage to the buyer. Build a **trust status** from signals that can be checked:
  1. Schema valid (structured outputs).
  2. Evidence found: the cited span contains the normalised value. A citation exists and string or number matching passes.
  3. Arithmetic holds: qty × unit price ≈ line total, Σ lines + tax + freight ≈ grand total, GST % matches the amount.
  4. Cross-field and cross-vendor sanity: currency and unit consistent, and outliers flagged (for example a unit price more than 3× the median of the other vendors; the threshold is an assumption).
  5. Two extraction runs, or two models, agree on the money fields.
  6. Source modality risk: photo > scanned PDF > digital PDF > XLSX.
- Give each field one of three states, Verified / Needs review / Missing, and explain why. That is easier to defend in the debrief than a single opaque score.
- Dual extraction doubles cost. Limit it to money fields or to photo and scanned inputs.

### Gaps
- No study was found that tunes agreement thresholds specifically for structured document extraction with Claude.
- No published calibration numbers specific to Claude were found.

## 4. Evaluation: golden sets, field-level P/R/F1, tolerance, regression testing

### Takeaway
Build a small hand-labelled golden set that covers every format, including hard cases. Score at field level: exact match for identifiers, normalised or tolerance match for numbers and dates, Hungarian matching for line items. Add consistency-check pass rate and a business KPI such as the *false auto-accept rate* on money fields. Re-run the set on every prompt or model change.

### Cited Findings
- DocParser defines field-level F1 by exact match: "the extraction has failed even if one single character is poorly predicted." — [arXiv 2304.12484](https://arxiv.org/pdf/2304.12484) (search summary)
- Invoice IE framework: field-level precision, consistency-check failures, and exact-match accuracy, plus "exact match and relaxed match scoring" with tolerance "for acceptable deviations due to formatting or rounding" (no values given). Standard metrics "may not capture the business-critical precision of structured fields such as invoice numbers, tax IDs, or payment terms." A business KPI, the false auto-approval rate, is also used. — [arXiv 2510.15727](https://arxiv.org/html/2510.15727v1)
- Business-document MLLM evaluation computes precision and recall over all key–value predictions and derives F1, both at field level and at document level. — [arXiv 2603.02789](https://arxiv.org/html/2603.02789v1) (search summary)
- Receipt benchmark: Hungarian-algorithm matching for line items, with an LLM judge used when exact matching fails. — [arXiv 2605.22413](https://arxiv.org/pdf/2605.22413) (search summary)
- Invoice benchmark comparing direct image input with Docling-to-markdown parsing: structured approaches generally did better, and results varied by model and document type. — [arXiv 2509.04469](https://arxiv.org/html/2509.04469v1) (search summary)
- Anthropic: define *specific*, multidimensional success criteria. Evals should mirror the real task distribution and include edge cases, and Claude can help generate more test cases. — [Claude docs: Define success criteria / develop tests](https://platform.claude.com/docs/en/test-and-evaluate/develop-tests)
- Anthropic: outputs vary between runs, so run several trials per task to get consistent results. — [Anthropic Engineering: Demystifying evals for AI agents](https://anthropic.com/engineering/demystifying-evals-for-ai-agents)

### Inferences
- A golden set for the take-home could have about 10–15 quotes: 2–3 per format (XLSX, digital PDF, scanned PDF, DOCX, angled photo, email), including adversarial cases such as a missing GST line, prices in lakhs or "per 100 units", a validity date in the past, and a handwritten correction. This is a sizing assumption, not a sourced figure.
- Suggested scoring: exact match for vendor name (after normalisation), GSTIN and part codes; absolute or relative tolerance for money (for example ±₹1 or ±0.5%, an assumption to state openly); ISO-normalised dates; units converted before comparison.
- Headline metrics for the deck:
  1. Field-level precision and recall on money fields.
  2. **False auto-accept rate.** This is a wrong value shown as Verified, the metric that matters at ₹4 crore.
  3. Review rate, meaning the share of fields sent to a human.
  4. Time to comparison.
- Regression testing: add the golden set to CI or a script and block a prompt or model change if money-field precision drops or false auto-accept rises.

### Gaps
- No industry-standard numeric tolerance for currency fields was found. It has to be stated as an assumption.
- No public golden dataset of procurement or RFQ vendor quotes was found.

## 5. PM take-home best practice

### Takeaway
Strong submissions commit to one thesis and anchor on one success metric with guardrails. They state assumptions and a cut list, show rather than tell (prototype, wireframes, one strong chart), name the risks and what they would change before shipping, and get ready for a live debrief where every decision is challenged. Reviewers are judging the reasoning more than the polish.

### Cited Findings
- Suggested order of work: "think first, research, commit to one idea, test it, build, then practice defending it." If no format is specified, "a structured doc that leads with your reasoning is a safe default." — [Aced (formerly Exponent) blog](https://www.aced.io/blog/ace-the-pm-take-home-assignment)
- The strongest submissions "anchor to a single success metric from the start, so every design choice traces back to it". Pair it with guardrails ("the most-skipped piece") and a falsifiable hypothesis with a success threshold. — [Aced](https://www.aced.io/blog/ace-the-pm-take-home-assignment)
- "Commit to one idea and state its hypothesis, instead of hedging across three." Fit the direction to the company's real situation, not a generic plan with the product name swapped in. Senior submissions should cover dependencies and sequencing. — [Aced](https://www.aced.io/blog/ace-the-pm-take-home-assignment)
- Debrief: interviewers probe "why this metric, what happens if the experiment fails, who internally would object, what you left out". Answer "if you shipped this tomorrow, what would you change?" proactively in the document. Common mistakes include restating the document instead of the reasoning, and using company details as decoration. — [Aced](https://www.aced.io/blog/ace-the-pm-take-home-assignment)
- "Almost every take-home concludes with a live presentation and Q&A… the discussion is often where interviewers get the strongest signal." — [Exponent course page](https://www.tryexponent.com/courses/pm/take-home/take-home-assignments) (search summary)
- One Uber candidate spent "about 15 hours thinking through the problem before I even worried about slide polish." — [Aced](https://www.aced.io/blog/ace-the-pm-take-home-assignment); original story at [Tan Thai substack](https://tanthai.substack.com/p/challenge)
- RocketBlocks gives three steps: frame the problem (narrow a broad prompt, state hypotheses), bring the solution to life (wireframes, one chart that makes the point), and acknowledge gaps. Do not sweep drawbacks "under the rug". Be ready to defend discarded alternatives. — [RocketBlocks](https://www.rocketblocks.me/blog/pm-interview-homework-assignment.php)
- Aakash Gupta: aim for "a doc that people wish was the quality being written at their company". "You can't just send in the ChatGPT response". Scorecard criteria are user insight, use of data, business sense, writing clarity and structured thinking. A typical length is 7–10 pages with charts and visuals. Things that stand out: talking to customers, a prototype, JTBD, impact sizing (rare), and a rollout plan ("Not everything needs to be an A/B test"). — [Product Growth (Aakash Gupta)](https://www.news.aakashg.com/p/the-ultimate-guide-interview-homework) (partly paywalled)
- Adding "a few bullets outlining production improvements" signals real-world thinking. — search summary of PM take-home guides ([Exponent](https://www.tryexponent.com/courses/take-home/take-home-intro)); exact page not verified.
- Lenny's Newsletter pieces on interviewing PMs and work trials exist but are paywalled, so their take-home advice could not be read. — [Lenny: How to interview product managers](https://www.lennysnewsletter.com/p/how-to-interview-product-managers), [Lenny hiring tag](https://lennysnewsletter.com/t/hiring)

### Inferences (suggested package for this assignment)
- **One-page decision note** at the front:
  - The problem: buyer trust at ₹4 crore.
  - The thesis: evidence-linked extraction plus exception-first review, not "auto-magic".
  - One north-star metric: false auto-accept rate on money fields ≈ 0, or time to a trusted comparison. Guardrails: review rate and cost per quote.
  - Explicit assumptions and a **cut list** of what is out of scope and why.
- **PRD / design doc**: personas (buyer, approver), JTBD, flows, the trust-status model from Section 3, HLD/LLD, eval plan from Section 4, risks and mitigations, and "what I'd change before shipping".
- **Working prototype**, because it beats wireframes: the comparison table with click-to-evidence, a review queue and an audit trail.
- **Short deck** for the debrief, centred on reasoning and not a recap of the document.
- **Demo video**: show the hardest case first, the angled photo with a flagged field resolved in review, then the happy path. Keep it short (my assumption: 3–5 minutes; see Gaps).
- Prepare answers to the challenge questions: why not trust the LLM's confidence? (Section 3.) What if Claude hallucinates a price? (Evidence check plus arithmetic plus review.) What did you cut?

### Gaps
- No sourced guidance was found on **demo video length or structure** for PM take-homes. The 3–5 minute figure is an unverified assumption.
- Reforge and Product School pages on take-homes were not retrieved, and Lenny's content was paywalled.
- Few first-hand hiring-manager sources were found. Most material is candidate-coaching sites.
