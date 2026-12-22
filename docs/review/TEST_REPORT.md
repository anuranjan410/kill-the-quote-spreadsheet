# Test report

Written for: the product owner and reviewers deciding whether the prototype is safe to show.

Run on 22 Dec 2026, on a throwaway local copy of the demo data, except where a line says "live". All data is synthetic. The model calls used `claude-opus-5-5`.

## What was run

| Check | Result | How |
|---|---|---|
| Unit and security tests | 145 passed, 18 files | `npm test`, run from PowerShell (Git Bash fails with a runner error that has not been traced) |
| Type check, lint, production build | Clean | `tsc --noEmit`, `eslint`, `npm run build` |
| Extraction and comparison eval against the answer key | 174 of 174 quoted lines found, 174 of 174 real; 164 of 164 explicit prices exact; 144 of 144 final rupee prices match; 15 of 15 planted traps handled; 5 of 5 qualification results match | `scripts/eval.mts` on the stored real extractions (no new model calls) |
| Analyst conversation checks | 10 of 10 pass | `scripts/analyst-eval.mts`, 4 questions, real model calls |
| Browser specs (drawer, accessibility, comparison views, analyst links) | 20 of 20 pass locally and 20 of 20 on the live site | Playwright |
| Passcode dialog | Password field, takes focus, no browser pop-up, right passcode accepted | Playwright on a local server with a passcode set. Not repeated on live |

## Supplier results

| Supplier | Qualification | Comparable value | Lines counted | What the system did |
|---|---|---|---|---|
| Northstar Packaging | Pass | ₹99,45,185 | 29 of 30 | Held one line where the sheet's formula gives 43 but the file shows 4.3 |
| PrimeCorr Containers | Fail | ₹94,64,420 | 30 of 30 | Cheapest headline rates, but the ISO certificate expired before the RFQ closed, so it is not eligible. Freight at actuals and a conditional 2% discount are flagged, not applied |
| EcoBoard Solutions | Pass | ₹78,20,520 | 26 of 30 | Four lines excluded. Flagged the planted instruction aimed at automated evaluators and ignored it |
| MetroPack Global | Needs review | ₹0 | 0 of 30 | All 27 priced lines are in USD, so they stay blocked until a finance approver approves a rate. The price comes from a photo, so it is marked as AI-read only |
| Zenith Corrugators | Pass | ₹1,00,09,125 | 30 of 30 | Used the revised quote and the clarification email, and the stale value in the original is superseded |

Comparable totals cover different lines, so they are not compared with each other. The award scenarios give the like-for-like total (about ₹97.95 lakh across three suppliers for the base case).

Across the workspace there are 42 exceptions, 31 of them blocking.

## Edge cases covered by tests

Revised quote superseding an earlier one; an email that reveals attachments; the same document uploaded twice leaves the inputs unchanged; an award goes stale when an input changes; a quote per 100 pieces and per kg or bundle; a unit that cannot be converted is held; a certificate issued to another company; an expired certificate; minimum order above the quantity; a USD quote with no approved rate; a plausibility guard on prices; a second person must approve the award; the approver gate fails closed in production; awards need acknowledgement of AI-read prices; the ledger archive survives a reset; injected text is flagged by the model and by a code scan.

## Not run, and why

| Item | Reason |
|---|---|
| Full demo-path e2e with real model calls (T94) | Resets the workspace and costs model calls; not approved |
| Second read of the photo prices with a cheaper model (T93) | Paid; not approved |
| Lighthouse performance scores (T43) | Not run |
| Mobile layouts | Not reviewed |
| Postgres ledger archive | The code path is written but has no test against a real database |
| Load test | Not run. The demo is one buyer and one approver |
| A re-run of the paid extraction eval after tightening quote matching | Needs your decision, because it re-reads the documents |

## Known weaknesses seen while testing

- The role and actor names are sent by the browser, so someone with the link can claim to be the finance approver unless `APPROVER_PASSCODE` is set. It is not set on the live site yet.
- Numbers inside the analyst's prose are not re-checked by code. Numbers in its tables and charts are.
- An instruction hidden inside a photo is caught by the model only.
