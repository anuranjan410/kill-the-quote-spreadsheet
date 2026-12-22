# API reference

All routes are under `/api`. Responses are JSON unless noted. This is an internal API for the app's own screens, not a public one.

## Headers

| Header | Used for |
|---|---|
| `x-demo-passcode` | Required on every route marked "gated" when `DEMO_PASSCODE` is set. |
| `x-role` | `buyer` or `approver`. A demo switch, not sign-in. |
| `x-actor` | Free-text name written to the ledger. |
| `x-approver-passcode` | Required for finance actions when `APPROVER_PASSCODE` is set. In production with no `APPROVER_PASSCODE`, finance actions return 403 unless `ALLOW_OPEN_APPROVER=1`. |
| `x-workspace` | The `seededAt` value the browser loaded. A write is refused with 409 if the demo was reset since. |

## Errors

| Status | Meaning |
|---|---|
| 400 | Request did not match the expected shape. The message says which field. |
| 401 | Demo passcode or approver PIN missing or wrong. |
| 403 | The role may not do this (for example, the buyer approving an award). |
| 409 | Stale workspace, or the award gate refused the submission. |
| 422 | The model declined the request (copilot). |
| 429 | Per-minute limit reached. |
| 502 | The model call failed or returned an unusable shape. |

## Read routes (open)

| Method and path | Returns |
|---|---|
| `GET /api/state` | The workspace: RFQ, documents and statuses, exchange rates, policy, outbox, awards, overrides, per-document check summaries and the computed comparison and exceptions. |
| `GET /api/ledger` | `{ events, brokenAt }`. `brokenAt` is null when the hash chain is intact. |
| `GET /api/documents/{id}/file` | The original supplier file. |
| `GET /api/documents/{id}/preview` | The parsed document with addressable locations (cells, paragraphs, pages), formula mismatches, attachments and the stored extraction. The evidence panel uses it to highlight the quoted text. |
| `GET /api/export?params=<json>` | An .xlsx with the comparison, exceptions and, if `params` is given, the award scenario. |

## Write routes (gated)

### `POST /api/documents/{id}/process`

Body: `{ "force"?: boolean, "noCache"?: boolean }`. Starts reading a document. Returns `202 { ok, queued }`, or `{ ok, skipped }` if it is already read or running. A cached reading makes no model call.

### `POST /api/review`

Buyer decisions on values and the finance rate. Body is one of, by `kind`:

| kind | Fields | Role |
|---|---|---|
| `accept_value` | supplierId, rfqLineId, reason? | buyer |
| `correct_value` | supplierId, rfqLineId, price, currency, basis, reason | buyer |
| `reject_value` | supplierId, rfqLineId, reason | buyer |
| `pick_formula_value` | supplierId, rfqLineId, choice `cached` or `computed`, reason? | buyer |
| `accept_alternative` | supplierId, rfqLineId, reason | buyer |
| `confirm_historical` | supplierId, rfqLineId, reason? | buyer |
| `set_weight` | rfqLineId, weightKgPerUnit, reason | buyer |
| `accept_answer` | supplierId, questionId, result, reason | buyer |
| `approve_fx` | currency `USD`, inrPerUnit (50 to 150), source (rate source and date, at least 5 characters) | approver |
| `undo` | index (position of the decision in the list) | per original action |

### `POST /api/award`

| action | Fields | Role |
|---|---|---|
| `run` | params | open; returns the scenario without saving it |
| `submit` | params, note, exclusionsAcknowledged, aiOnlyAcknowledged (optional) | buyer. Refused with 409 and a `gate` list if an awarded price has no matching quote in the document (`not_found`), or rests on a photo reading or unmatched evidence and `aiOnlyAcknowledged` is not true. Values a person accepted or corrected count as confirmed. |
| `decide` | id, decision `APPROVED` or `REJECTED`, comment | approver |

Scenario params include qualification mode, excluded or limited suppliers, a supplier-count limit, capacity on or off, a freight allowance, and a hypothetical USD rate (labelled not approved).

### `POST /api/clarify`

Body: `{ supplierId, exceptionIds[1..60], tone? }`. Claude drafts one email using only that supplier's facts. The draft goes to the outbox. A draft with a leftover placeholder is refused.

### `POST /api/copilot`

`{ action: "draft", need }` returns an RFQ draft (title, lines, questionnaire, terms, cover email). `{ action: "release", draft, assumptionsConfirmed? }` writes one invitation per approved supplier to the outbox. Nothing is emailed.

### `POST /api/analyst`

Body: `{ question, history? }`. Returns the answer text, any tables and charts, source tokens, and the `inputHash` of the data it used. Limited to 12 questions a minute.

### `POST /api/reset`

Re-seeds the inbox and clears decisions. The extraction cache is kept. The previous ledger is moved to an archive (table `ledger_archive` in Postgres, `ledger-archive.json` in the file store), not deleted; the live ledger starts again at 1.
