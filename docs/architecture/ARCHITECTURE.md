# Architecture

The full design, written before the build, is `docs/superpowers/specs/2026-12-21-kill-the-quote-spreadsheet-design.md`. This page describes what exists now.

## 1. Shape

One Next.js 16 app (React 19, Tailwind 4). Screens and API routes live in the same project. State is in Postgres in production and in files on disk when no database is configured.

```
Browser (buyer or approver)
   |
   v
Next.js app on Render
   |- screens: Inbox, Comparison, Exceptions, Analyst, Award, RFx copilot, Ledger
   |- API routes (see docs/api/API.md)
   |
   |- Claude (Anthropic API): reads documents, drafts RFQs and emails, runs the analyst's tool loop
   |- Code: checks, units, currency, totals, qualification, award scenarios, ledger
   |
   v
Store: Postgres (Supabase) when DATABASE_URL is set, otherwise .local-store on disk
```

## 2. Who does what

| Work | Done by | Why |
|---|---|---|
| Reading a document into structured values | Claude | Formats and wording vary too much for fixed rules |
| Finding the quoted number in the source text | Code | A model can sound sure and be wrong |
| Unit conversion, currency, totals, award scenarios | Code | Must be repeatable and checkable |
| Deciding that a supplier passed a mandatory question | Code, on the extracted answer, with a person able to override | Needs a logged reason |
| Drafting an RFQ or a supplier email | Claude, then checked by code for placeholders and cross-supplier leaks | Language work |
| Answering a buyer's question | Claude choosing tools, tools doing the numbers | Totals cannot come from the model |

## 3. Reading a document

1. Parse by format: spreadsheets cell by cell (with formulas and cached values), PDFs and Word by text, emails with their attachments, photos as images.
2. Claude returns structured lines, each with a quote and a location. The raw output is cached by file hash, model and prompt version.
3. `src/lib/extract/verify.ts` re-checks every value on each load. It looks for the number in the source text near the cited place. The result is one of: matched, relocated, elsewhere, not found, image read (photos), PDF unverified.
4. Only matched and relocated count as checked by code. The others go to a person.
5. Later documents can supersede earlier ones.
6. Instruction-like text is flagged and ignored. The model is told to report it, and a separate code scan (`extract/injection.ts`) reads all parsed text, so a document that fools the model still raises a security exception. The document text is escaped so it cannot close the wrapper the prompt puts around it. A photo is read by the model only.

Because verification runs on load, a change to the checker applies to values that were read earlier, without paying for a new read.

## 4. Comparison and exceptions

`src/lib/compute` merges every supplier's current values onto the 30 RFQ lines, converts units and currency, and decides for each cell whether it is comparable, blocked, missing or not awardable. Anything the system will not decide alone becomes an exception with a severity and the action that would resolve it. The cell panel's trail (`valueTrail`) tells the reader which steps were Claude, code or a person.

## 5. Award

`src/lib/award` runs deterministic scenarios: the cheapest eligible quote per line, then moves to respect declared capacity, with an optional limit on suppliers. A scenario carries an input hash. A submitted award stores that hash, and it goes stale if the inputs change. The approval screen splits the award's value into code-checked, person-confirmed and AI-read-only. A submit is refused if an awarded price has no quote found in its source, and needs an explicit acknowledgement if any awarded price is AI-read only (a photo, an unverified PDF, or found elsewhere in the file).

## 6. Analyst

`src/lib/analyst` gives Claude a set of tools: overview, comparison, supplier profile, exceptions, evidence, award scenario, table, chart and Excel export. Claude decides which to call. Numbers in tables and charts must come from a tool result. Source chips in the answer are resolved against live data before they are shown.

## 7. Trust and access

- Roles buyer and approver are a switch sent as headers. They are not sign-in.
- `DEMO_PASSCODE` gates every route that writes data or calls Claude. `APPROVER_PASSCODE` adds a PIN to finance actions. In production finance actions are refused outright if no PIN is configured. Both are typed into an in-page password box.
- Per-minute limits protect the analyst, copilot and clarification routes.
- A hash-chained ledger records every decision; a demo reset archives the old entries instead of deleting them. A stale-workspace header stops an old browser tab from writing into a fresh demo.

## 8. Storage

Three tables, created on first use: `kv` (JSON by key, including the extraction cache), `files` (document bytes) and `ledger`. The file store has the same interface, so tests run without a database.

## 9. Hosting

Render web service (free plan, deploys by hand from GitHub) and a Supabase Postgres project reached through the Session pooler. Read routes are marked request-time only so a build never opens the database. Steps are in `docs/deployment/RENDER.md`.

## 10. Tests

| Layer | What |
|---|---|
| Unit and security | 145 tests in 18 files, no network (vitest; run from PowerShell on Windows) |
| Extraction eval | Stored model results scored against the answer key |
| Analyst checks | Real Claude calls, pattern checks plus tool traces |
| Browser | Playwright: accessibility on every screen, evidence panel, compare views, source chips, and a full demo path that makes real calls |

## 11. Known limits

Landed cost (freight, duties, payment terms) is not modelled and shows as a caveat. Roles are not sign-in. Numbers written in the analyst's prose are not re-checked by code, only those in its tables and charts. State and ledger are not written in one transaction. The Postgres ledger archive has no test against a real database. The extraction score (174 of 174 lines) is against an answer key this project wrote, on synthetic documents. The full list is in `docs/review/FAILURES.md` and `docs/review/TEST_REPORT.md`.
