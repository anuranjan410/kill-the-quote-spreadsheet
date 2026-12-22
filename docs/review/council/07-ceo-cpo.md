# Council review 07: CEO/CPO seat

Reviewer seat: CEO/CPO of a procurement software company. Question: does this candidate show product judgement?
Labels: **Verified** = I read or saw it in the repo, deck, screenshots or live site. **Opinion** = my judgement.
Not read: `source_material/`. No paid API calls. Live app checked only with HTTP GET (200 in about 2 s, loads the shell).

## Position

**Hire-leaning yes, invest-leaning no.** (Opinion)
The candidate shows real product judgement: they spotted that extraction is the easy half and that trust in each number is the hard half. They scoped honestly and wrote down what they did not know. That is rarer than a good demo.
As a standalone company the wedge is thin, and the prototype does not prove customer pain or value. That is expected for a take-home, but the candidate does not say what they would do to find out.

## Is it worth building?

- Quote normalisation and comparison is a feature, not a company. Coupa, Ivalua, Jaggaer, Zycus, Fairmarkit and Aerchain itself all sell bid leveling, and every one of them is adding LLM document reading. (Opinion)
- As a module inside a sourcing suite it is worth building. Messy-reply ingestion is a real gap in tail-spend and mid-market RFQs. (Opinion)
- Nothing in the repo shows a single buyer was asked. The PRD says "No interviews were held" and "a working description of the problem, not a finding". (Verified) That is honest, and it is also the biggest hole.

## Is the differentiation credible?

Reading is a commodity. The credible differentiator is the **trust layer**: the model must cite a quote and a place, code checks the number against the source text, the model never does arithmetic or picks an FX rate, and a finance approver sees how much of the award value is code-checked, buyer-confirmed or AI-only. (Verified in README, note and screenshots.)
- Strength: the "AI read only" label for photos and the blocked USD cell (screenshot 02 shows MetroPack "blocked, quoted in USD, no buyer-approved rate" on every line). This is the right instinct for a buyer who signs a ₹1 crore award.
- Weakness: "found in the source text" proves transcription, not correctness. The candidate says so in the README and the note. Honest, but it means the headline safety claim is narrower than the deck's tagline suggests. (Opinion)
- Weakness: a competitor can copy cite-and-verify in a sprint. Durable differentiation would be accumulated supplier history, corrections and category benchmarks. The prototype explicitly has none ("does not learn from earlier corrections"). (Opinion)

## Is the customer problem significant?

- Plausible and familiar: days of retyping, per-100 versus per-piece errors, missing line read as zero. (Opinion: matches what I hear from buyers.)
- But the demo's own numbers undercut the stakes. The best award is ₹97.95 lakh across 30 lines, only 2.1% below the best single supplier (screenshot 07). (Verified) The note says "a buyer with ₹4 crore to commit" while the demo award is about ₹1 crore. (Verified inconsistency)
- The value is avoided error and time, not price savings. The prototype never quantifies either.

## Can it create measurable value?

- The PRD proposes targets (under 30 minutes to a trusted comparison, over 90% of values code-checked, zero wrong values in awards) and says none has been measured. (Verified)
- No baseline is given for today's time per event, no cost-of-error estimate, no pilot design. A CPO cannot take this to a budget holder. (Opinion)
- Evidence quality: 174/174 lines, 15/15 traps, analyst 10/10, all on synthetic data the candidate built, from one run. The candidate says exactly this. (Verified) Good honesty, near-zero evidential weight.

## Is the prototype convincing?

- Strong: breadth and finish. Seven screens, ledger, roles, staleness, accessibility scan, an Excel export, a demo with planted traps that map to real buyer pain. Comparison and award screens look credible. (Verified from screenshots)
- Strong: the live site is up. (Verified)
- Risk: it is broad, and the demo story is sprawling. RFx drafting, inbox, comparison, exceptions, analyst, award, ledger is a whole suite in seven minutes. Judgement would have been cutting two of them. (Opinion)
- Hygiene slips a reviewer will notice (Verified):
  - README still says "Live app: to be added after deployment" and video links "to be added", but the site is live and the walkthrough script quotes the URL.
  - README says 12 documents; the walkthrough script says 10 after reset, with two more appearing later.
  - Walkthrough script embeds the demo passcode in a repo document. Low risk for a demo, but it is a public-repo habit.
  - First load can take about 30 s on the free server (per the candidate's own script).
- The analyst script has a fallback for wrong answers ("say that one needs checking"). That is candid, and it tells me live LLM output is not fully reliable. (Opinion)

## Top 3 findings

1. **The trust layer is the product judgement, and it is genuinely good.** The decision to move from "extract" to "which number can I defend" is the insight. The "checked does not mean correct" disclaimer shows self-awareness. (Opinion, backed by Verified artefacts)
2. **There is no customer evidence and no value number.** No interviews, no baseline, unmeasured targets, synthetic-only accuracy. The candidate is honest about it but proposes no plan to get it. (Verified)
3. **The weakest spot is known and left open.** 28 of 175 lines come from the photo with only the buyer checking, a second-model read was descoped, and the document-total versus line-sum check was descoped. These are the cheapest controls and the ones a real wrong-number incident would come from. (Verified, from the note)

## Strongest counter-argument (against my position)

"Honesty is not evidence. Every proof point is self-authored: they built the documents, the traps, the answer key and the evals. A pipeline that finds 15 of 15 traps it was designed around says nothing about the 16th trap in a real supplier's PDF. A candidate who ships seven screens but zero customer conversations has shown craft, not product judgement. Product judgement is choosing what to learn first, and here the first thing to learn, whether buyers trust or even want this, was skipped." This is a fair hit. My answer is that the take-home format forbids customer access and the candidate flagged the gap, but I would want them to say what they would do in week one.

## Ranked recommendations

1. **Lead the demo with the exception, not the tour.** Open on the Comparison with MetroPack's blocked USD cell and the Northstar stale-formula cell ("₹43.00 excluded"), then click one number to its source. 60 seconds. Show the RFx copilot last or cut it. (Opinion)
2. **Add one page on value and the first real test.** Baseline hours per event (even an assumed range, labelled assumed), cost of one wrong award, and a week-one plan: 5 buyer interviews and 10 real, redacted quote sets, scoring extraction and trust-label comprehension. Fix the ₹4 crore versus ₹1 crore mismatch. (Opinion)
3. **Close the cheap controls or say why not.** Build the document-total versus line-sum check and a second read of photo prices, or show the numbers on how much value rides on them. Also fix the README (live URL, document count, video links) before anyone opens it. (Opinion)

## What should the demo show first?

The moment the system refuses to guess: a supplier is cheapest on paper, but its cells are blocked or flagged and the reason is visible in one click. Then the approval screen's "code-checked / buyer-confirmed / AI-only" split. That is the sentence that makes a procurement head lean forward. Do not open on the inbox, and do not open on the chat analyst. (Opinion)

## What would stop an investment or a hire?

- Investment stoppers: no evidence of paying demand, no moat beyond a prompt-and-verify pattern, and incumbents shipping the same reader. (Opinion)
- Hire stoppers: I see none in the artefacts. Things that would stop me in the room: defending the "checked" label as sufficient, being unable to say who the first customer is, or over-claiming the 174/174 result. (Opinion)

## The 8 toughest questions

1. Name five people who would pay for this. What did they say when you asked? If you have not asked, why did you build seven screens first?
2. Your eval is 15 of 15 traps you planted. What is your estimate of accuracy on a real supplier PDF, and how would you find out in one week?
3. "Checked by code" means the number appears in the document. A buyer under deadline reads that as "correct". What is your evidence that they read the disclaimer?
4. 28 of 175 lines come from a photo and only the buyer checks them. Why was that the line you drew, and what would a wrong photo price cost?
5. The best award in your demo is 2.1% under the best single supplier. Where is the money for the customer: time saved, error avoided, or price? Give me a number and a source.
6. Coupa, Zycus and Aerchain all read documents with LLMs now. What do you have that they cannot ship in a quarter?
7. A supplier learns the system flags "instructions to AI evaluators". What stops them gaming the extraction, and what stops a buyer being blamed for an award the system told them was fine?
8. If you could ship one of the seven screens and delete six, which one, and what metric would tell you in 30 days it was right?
