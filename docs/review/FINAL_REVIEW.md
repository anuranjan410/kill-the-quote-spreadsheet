# Final review

Written for: the product owner, and any reviewer who needs to decide whether the take-home is ready to submit.

Date: 22 Dec 2026. Sources: the council notes in `docs/review/council/`, `COUNCIL.md`, `FAILURES.md`, `TEST_REPORT.md` and `DESIGN_AUDIT.md`. Scores are my own judgement of the prototype against the brief's stated outcomes, not an independent audit.

## Verdict

READY WITH FIXES.

The core loop works on synthetic data: draft the RFQ, read five vendors' replies in different formats, compare them side by side, answer questions with sources, and reach an award that a second person approves. The checks that matter pass (see the test report). What stops me saying READY without conditions is a short list that is mostly about the live deployment and the recording, not the product logic:

1. `APPROVER_PASSCODE` is not set on the live site, so finance approval is refused there until the owner sets it and redeploys.
2. The demo passcode is short and easy to guess, and it must not appear in the public repository.
3. The walkthrough and analyst recordings do not exist yet.
4. The deck still says 119 tests (the suite has 145) and its screenshots predate the colour change.
5. The full paid demo-path run has not been repeated since the last round of changes.

## Scores

Scale 1 to 10. Where I give a low score the reason is in the notes column.

| Dimension | Score | Notes |
|---|---|---|
| Fit to the brief | 8 | All the stages the brief asks for are present. Landed cost (freight, duties, payment terms) is not modelled and is said so on screen |
| Extraction accuracy | 9 | 174 of 174 lines on the answer key. The data is synthetic and the key was written by the same project, so this proves the pipeline, not real-world accuracy |
| Evidence and trust | 9 | Every value carries a quote and a place that code checks. Photo reads are labelled as AI-read only and need acknowledgement before an award |
| Arithmetic and normalisation | 8 | Formulas are recomputed, units and USD handled, an unconvertible unit is held. The plausibility guard is a rule of thumb |
| Comparison clarity | 8 | Prices first, one status chip per number, a clear lowest tag. Three views. Some text is long |
| Conversational analyst | 7 | 10 of 10 checks pass, tables and charts trace to tool results. Numbers written in prose are not re-checked |
| Award and approval | 8 | Second-person approval, stale detection, evidence gate. Split shares and negotiation are out |
| Security and access | 5 | Prompt-injection handled in code and by the model for text. Roles are claimed by the browser, finance is protected only by a PIN once it is set, and one export route needs no sign-in |
| Auditability | 8 | Hash-chained ledger, archived on reset. The Postgres archive path is untested |
| UX and accessibility | 7 | Axe checks and keyboard paths pass on seven pages. Lighthouse and mobile are not checked, some cosmetic roughness remains |
| Reliability and deployment | 6 | Live site works and was checked. The free plan sleeps and takes about a minute to wake. State and ledger are not written in one transaction |
| Test coverage | 8 | 145 tests, 20 browser specs, two evals. Postgres, load and mobile are untested |
| Documentation | 7 | README, API notes, design note, council and failure register exist. The design document for submission is not finished and the deck is stale |
| Honesty about limits | 9 | Limits are written on screen and in the note, and the failure register lists what is only partly handled |
| Demo readiness | 6 | Works end to end, but recordings are not made and the finance step needs the passcode set first |

Overall, about 7.5 of 10.

## Top 25 questions leadership is likely to ask

Short answers. "Not done" means exactly that.

1. Does it work on real supplier files? Only synthetic ones so far. The formats (Excel, Word, PDF, email, photo) are real file types.
2. How accurate is the extraction? 100% on the project's own answer key. On real data expect lower; the system shows its checks so errors are visible.
3. How do you know a number is right? Each value has a quote and a place, and code looks for the quote in the file. Formulas are recomputed in code.
4. Can the AI do the arithmetic? No. Code does it.
5. What if the AI makes up a number? The quote check fails and the cell is flagged. Prices read from photos cannot be checked this way, so they are labelled AI-read and need a person to acknowledge them.
6. What does a buyer see when it is unsure? A chip that says Checked, Needs check, Missing or Blocked, with the next action.
7. What happens with USD quotes? They stay blocked until a finance approver approves a rate.
8. Who can approve an award? A second person. A different name from the submitter is required, and finance actions need the finance PIN once it is set.
9. Can a supplier trick the AI? A planted instruction in a document is flagged by the model and by a code scan and ignored. An instruction inside a photo is caught by the model only.
10. What if a quote is revised? The latest document supersedes the earlier one, the old value is shown as superseded, and an award made on old inputs is marked stale.
11. What if the same file is uploaded twice? Nothing changes.
12. What about freight, tax and payment terms? Not modelled. They are shown as caveats and flagged.
13. Does it support split awards? Yes, by capacity and by the best set of at most N suppliers. Share percentages and negotiation are not built.
14. Can we audit what happened? Yes, in a hash-chained ledger that shows tampering.
15. Is it secure enough for production? No. Roles come from the browser. It is a prototype with a passcode.
16. Where is the data stored? On disk locally, in Postgres (Supabase) on the live site.
17. What does it cost per RFQ? About twelve model reads for the demo set. I have not costed it properly; the stored runs report token counts.
18. How long does a read take? The stored runs record the time for each document, but I have not summarised them. An analyst answer took about 16 seconds in the latest check.
19. Which model is used? `claude-opus-5-5`, set by one environment variable.
20. What breaks first at scale? Reading in one request, a single database write path, and no queue for many documents.
21. What did you leave out on purpose? Landed cost, negotiation, real email sending, supplier portal, sign-in. They are in the one-page note.
22. How was it tested? 145 unit and security tests, 20 browser specs, an extraction eval and an analyst eval.
23. What is not tested? Postgres archive, load, mobile, a real-data pilot, and the paid full demo run since the last changes.
24. Why not a spreadsheet plus an AI chat? Because the chat cannot prove its numbers or track revisions; here each number has a source and a status.
25. What would you do next? Landed cost, real sign-in with roles, a pilot on real RFQs with a measured accuracy number, and a queue for reading documents.

## Conditions for READY

Set the approver passcode and change the demo passcode, run the full demo path once with real calls, record both videos from the final deployment, refresh the deck, and finish the design document.
