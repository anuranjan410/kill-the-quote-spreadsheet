# Kill the Quote Spreadsheet

A prototype that helps a buyer draft an RFQ, reads whatever the suppliers send back (Excel, PDF, Word, a phone photo, an email), puts every quote on the same lines, units and currency, and lets the buyer ask questions about the result until they reach an award they can defend.

It was built for Aerchain's product take-home. Every supplier, price and document in it is made up.

- Live app: https://kill-the-quote-spreadsheet-uozq.onrender.com (writes need the demo passcode; reads are open). Finance approval is refused there until an approver passcode is set on the server.
- Walkthrough video and analyst conversation video: to be added
- One-page note on what I decided and left out: [docs/design_note/one-page-note.md](docs/design_note/one-page-note.md)

## The demo

The category is corrugated packaging. The RFQ has 30 lines and an eight-question questionnaire, and five suppliers answered in five different ways:

- Northstar sent an Excel file that ignores the template, with a stale formula cell and some prices quoted per 100 pieces.
- PrimeCorr sent a PDF on letterhead. Freight "at actuals" and a conditional discount sit in the footnotes, and its ISO certificate has expired.
- EcoBoard sent a Word document that quotes 27 of the 30 lines, offers a different board for one line, and carries a hidden instruction aimed at AI evaluators.
- MetroPack sent a photo of a printed rate card, quoted in US dollars, with one smudged price.
- Zenith sent an email saying "same as last year", then a revised Excel file and a clarification that fixes a typo.

## What a buyer does with it

A progress bar at the top of every screen shows six steps (Define the RFx, Collect and read, Compare, Resolve issues, Award and approve, Record the decision), what state each is in, who owns the next action and a link to it. Statuses use plain words with an icon. The machine code (PASS, BLOCKED and so on) stays in a tooltip and in the exports.

1. Inbox. Press "Process all" and Claude reads the documents, including the attachments that arrive inside emails. It starts with 10 and reaches 12 after a second "Process all", once the Zenith email has been read.
2. Comparison. Every supplier on the same 30 lines in rupees per RFQ unit, with the questionnaire answers next to the prices. The page has three views: the table, a heatmap of how far each price is above the best eligible one, and a coverage chart. Clicking any number opens the supplier's own document with the quoted text highlighted, and a short trail of who did what to get from the document to that number.
3. Exceptions. Everything the system would not decide alone: a USD quote with no approved rate, a minimum order above the quantity, a price read from a photo, a formula that disagrees with its own cache. The buyer can accept, correct or reject each one with a reason, or have Claude draft one email per supplier asking about it.
4. Ask the analyst. Plain-language questions over the whole comparison, answered with text, tables, charts and Excel exports. Source chips in the answer open the evidence behind each claim, and a chip that points at nothing is struck through.
5. Award. A decision summary comes first: the chosen scenario, the lowest single supplier and the gap to it, which suppliers cannot be compared fairly, what still blocks the decision, and who acts next. The buyer submits a scenario and a finance approver signs off. The approval screen shows how much of the award's value was checked by code, confirmed by the buyer, or is only the AI's reading. If the data changes after submission the award is marked stale.
6. RFx copilot. The buyer describes what they need in words and Claude drafts the scope, lines, questionnaire and terms. Releasing it writes to an outbox. Nothing is emailed, and the draft does not feed the Inbox, which uses the prepared RFQ. The copilot is first in the top menu, but the demo starts at the Inbox.
7. Ledger. Every decision is recorded in a hash-chained log.

The "Acting as (demo)" switch at the top right changes between the buyer (Priya) and the finance approver (Amit). It is a demo control, not real sign-in.

## How it decides what to trust

Claude reads the documents and does the language work. Code does everything else.

- Claude never does arithmetic. Unit conversion, currency conversion, totals and award scenarios are all code.
- Every price comes with a quote and a location. Code looks for that number at that place in the supplier's document. If the number is not in the source text, the value is flagged however confident the model sounded. If it is found only far from where the model said, it counts as weaker evidence and goes to a person.
- Spreadsheet formulas are recomputed and compared with the value the file shows.
- Photos have no text for code to check against, so they are labelled as the AI's reading only.
- USD prices stay blocked until the finance approver approves a rate. Claude is not allowed to pick one.
- A supplier who fails a mandatory question cannot win a line unless someone overrides it, and the override is logged.
- A price far outside the other quotes, or zero, is held back for review.
- A quote with a minimum order above the RFQ quantity is shown, explained, and skipped by the award.

A "checked" label means the number matches what the supplier wrote. It does not mean the supplier's price is right, and the screens say so.

## Run it

You need Node 22 or later and an Anthropic API key.

```bash
npm install
cp .env.example .env        # then put your key in .env
npm run dev -- --port 3210
```

Open http://localhost:3210 and press "Process all" on the Inbox. The first read of each document calls Claude. Results are cached by file hash, so reading the same file again is free.

Settings in `.env`:

- `ANTHROPIC_API_KEY` is required. `CLAUDE_MODEL` defaults to `claude-opus-5-5`.
- `DATABASE_URL` is optional. Without it the app stores everything in `.local-store` on disk. With it, the app uses Postgres.
- `DEMO_PASSCODE` is optional. If set, every action that writes data or calls Claude needs it.
- `APPROVER_PASSCODE` guards finance actions (approving a rate, approving or rejecting an award). Locally it is optional. In production, finance actions are refused while it is empty, unless you set `ALLOW_OPEN_APPROVER=1` for a private demo.

The supplier documents are in `data/supplier_documents`, with the answer key in `data/golden_truth`. `npm run generate:data` rebuilds them.

## Tests and measurements

```bash
npm test                       # unit and security tests (153 in 19 files), no network
npx tsx scripts/eval.mts       # extraction accuracy against the answer key, from stored model results
npx tsx scripts/analyst-eval.mts   # analyst conversation checks (real Claude calls)
npm run e2e                    # browser tests, needs the app running on port 3210
```

On Windows, run `npm test` from PowerShell or cmd. From Git Bash the test runner sometimes starts with "no tests" (an environment fault I could not trace); the same command from PowerShell was stable in my runs.

The browser tests include an accessibility scan of every screen. One of them, `demo-path`, resets the workspace and makes real Claude calls. The others use saved readings only.

The last extraction eval found all 174 quoted lines, with no invented ones, and every price right as written. It handled all 15 planted traps and all five qualification results. The analyst checks passed 10 of 10. The full tables are in [tests/extraction/RESULTS.md](tests/extraction/RESULTS.md) and [tests/extraction/ANALYST.md](tests/extraction/ANALYST.md).

Read those numbers with care. The dataset is synthetic and I built it, so it shows that the pipeline handles these edge cases. It says little about real supplier documents. It comes from one run, and model output varies between runs.

## What is not here

- Email is stubbed. Documents arrive through an inbox view and the copilot's release goes to an outbox.
- There is no real sign-in. Roles are a switch, with optional passcodes.
- Photos are not checked by code. A second read by another model would help and is not built.
- The system does not compare a document's stated total against its own lines.
- Landed cost (freight, duty, non-recoverable tax) and the buyer's baseline spend are not modelled, so the app shows no savings figure. The award screen says so.
- There are no executive dashboards, and suppliers are not invited or given deadlines from inside the app.
- It handles one RFQ at a time and does not learn from earlier corrections.

## Layout

```
src/app          screens and API routes
src/lib/extract  prompt, schema, the quote check (verify.ts)
src/lib/compute  normalisation, comparability, exceptions
src/lib/award    scenarios, evidence levels, staleness
src/lib/analyst  the analyst's tools and citation checks
src/lib/compare  view models for the heatmap and coverage views
data/            synthetic supplier documents and the answer key
tests/           unit, extraction eval, browser tests
```

More background is in [PROJECT_CONTEXT.md](PROJECT_CONTEXT.md) and [docs/](docs).
