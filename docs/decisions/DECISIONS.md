# Decision log

Each entry says what was decided, why, and what it costs. Newest last.

## D1. Claude reads, code calculates
Claude turns documents into structured values and writes language. All arithmetic, unit conversion, currency, totals and award scenarios are code.
Why: a model can be fluent and wrong about a number, and a total has to be repeatable.
Cost: more code to write, and some cases a model could have handled need a rule.

## D2. A value is "checked" only if code found it in the source
Every value carries a quote and a location. Code looks for the number in the supplier's text near that place. A number found only far away, or not at all, goes to a person however sure the model sounded. Photos have no text, so they are labelled AI read only.
Why: model confidence is not evidence.
Cost: photos stay the weakest spot. 27 of the MetroPack values need a person.

## D3. "Checked" does not mean "right"
The screens say a checked number matches the supplier's document, not that the price is good.
Why: a buyer who reads "checked" as "correct" will stop looking.

## D4. No currency conversion without an approved rate
A USD price stays blocked until a finance approver approves a rate with its source and date. Claude may not choose one. A what-if rate is allowed in the analyst and is labelled hypothetical.
Why: the exchange rate is a finance decision, and an invented rate looks the same as a real one on screen.
Cost: the dollar supplier is out of every total until someone acts.

## D5. Missing is not zero
A line a supplier did not quote is shown as missing and excluded from totals. Coverage is shown beside every total.
Why: a total that silently drops lines makes that supplier look cheap.

## D6. No automatic award
The buyer submits a scenario and a second role approves it. Conditional discounts never enter a recommendation. A supplier that failed a mandatory question cannot win a line without a logged override. An award goes stale if its inputs change.
Why: the decision is large and has to be defended later.

## D7. The analyst uses tools, not memory
The analyst calls tools over the real data. Numbers in tables and charts must come from a tool result, and source chips are checked against live data before they are shown.
Why: totals cannot come from the model, and a claim without a source cannot be checked.

## D8. Clarification emails use one supplier's facts
Each draft is built from a single supplier's facts, so it cannot mention another supplier's prices. Drafts go to an outbox and are not sent.
Why: leaking one bid to a competitor ends the trust the process depends on.

## D9. Prompt injection is flagged and ignored
Instruction-like text inside a supplier document is raised as a security exception, not obeyed.
Why: supplier files are untrusted input.

## D10. One app, Postgres in production, files in development
A single Next.js app serves screens and API. Without `DATABASE_URL` it stores to disk, which keeps tests and local work simple.
Why: a deadline of 48 hours and one developer.
Cost: no separate worker. Reading a document runs inside the same server after the response is sent.

## D11. Roles are a switch, with passcodes
Buyer and approver are chosen with a selector. A demo passcode gates writes and Claude calls, and an approver PIN gates finance actions when set.
Why: real sign-in was out of scope for a prototype.
Cost: not a security boundary. The product page says so.

## D12. Cached readings, verified on every load
The model's raw output is cached by file hash, model and prompt version. The checker runs again each time the cache is loaded.
Why: a reset or a redeploy costs nothing, and an improved checker applies to old readings.

## D13. Comparison views: table, heatmap, coverage
No pie or line chart. Parts of a whole do not apply to prices, and nothing here is a time series. The page explains this.
Why: the chart has to answer a question the buyer has.

## D14. Read routes never touch the database at build time
The state, ledger and export routes are marked request-time only.
Why: a build that opens the production database fails when a variable is wrong. It failed once on Render, and the fix was confirmed by building with an unreachable address.

## Left out on purpose

- Real email, real sign-in, supplier-facing screens.
- A second read of photo prices by another model, and a check of each document's stated total. Both would help and are unbuilt.
- Learning from earlier corrections.
