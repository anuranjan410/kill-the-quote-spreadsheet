# Council 04: Solution and Data Architect review of Quote Desk

Scope read: `src/lib/store/*`, `src/lib/ledger/hash.ts`, `src/lib/workspace/{state,view,process}.ts`, `src/app/api/*/route.ts` (award, review, reset, clarify, ledger, state, process), `compute/index.ts` inputHash, DECISIONS D10/D11. I did not run the app or touch the database. Labels: **Verified** = read in code. **Opinion** = my judgment.

## Position

The architecture is sound for a take-home demo and unusually disciplined for one. A single `Store` seam (file locally, Postgres in production), one atomic `update()` for the workspace, an `inputHash` that blocks stale approvals, and a hash-chained ledger are the right ideas, and they are mostly implemented correctly. (Verified: `store/types.ts:23-35`, `postgres.ts:37-46` uses `select … for update`, `postgres.ts:66-75` locks the ledger table.) The weak point is the trust boundary. Identity and role are client-asserted, so segregation of duties and the "tamper-evident" claim are only as strong as an honest browser. That is acceptable if it is stated as a demo stand-in (D11 does), and it is not acceptable if it is described as control. Opinion: ship it, but word the claims carefully.

## Top 3 findings

### 1. Segregation of duties and role checks rest on spoofable headers (Verified)
- `view.ts:12-15`: `role` and `actor` come straight from `x-role` and `x-actor`. Any caller can send `x-role: approver`.
- `award/route.ts:72`: "submitter cannot approve their own award" compares `rec.submittedBy === actor`. Changing `x-actor` defeats it, so one person can submit as "Priya" and approve as "Amit".
- `view.ts:40-41` and `view.ts:53-55`: both passcodes are optional. If `APPROVER_PASSCODE` or `DEMO_PASSCODE` is unset, the check returns `null` or `true`, so the approver gate silently disappears. A misconfigured deploy fails open.
- Passcodes are one shared secret each, compared with `===` (not constant-time), with no attempt limit. The wrong-PIN ledger entry (`view.ts:46`) is a good touch but does not throttle.
- GET routes are unauthenticated: `state`, `ledger`, and (check) `export` return full quote data without a passcode (`state/route.ts:6`, `ledger/route.ts:7`). Opinion: for a procurement tool with competing suppliers' prices, that is the larger exposure.

### 2. Workspace state and the ledger are not written atomically, and several guards re-check on stale data (Verified)
- `award/route.ts:56-61` and `review/route.ts:83-85`: `updateMeta` commits, then `ledger()` runs as a second, separate write. A crash or Postgres error between them leaves an approved award or override with no audit event, which defeats the point of the ledger. There is no outbox or shared transaction.
- `award/route.ts:73-81`: the stale check `rec.inputHash !== computed.inputHash` uses the view read at line 20. The `updateMeta` re-check at lines 77-80 only re-checks `status`, not the hash. An override landing between those two points lets an approval go through on inputs the approver never saw. Narrow window, real TOCTOU.
- `review/route.ts:67-75` (undo): the target is read from `getMeta()` at line 67, but removed by array index inside `updateMeta` at line 72. If another write shifts the array, a different decision is undone and the ledger records `removed` from the new index. Index-based undo is unsafe under concurrency; use an override id.
- `file.ts:73-78` `putFile` is outside the lock and writes bytes then `.mime` non-atomically; a concurrent `getFile` can see bytes with a missing mime. Dev-only, low impact.
- `process.ts:56-61`: the child-document registration test uses `meta` read at line 38, so two jobs can both append `attachment_registered` (the `updateMeta` guard stops the duplicate document, but the event is still written twice).

### 3. The hash chain is tamper-evident only against casual edits, and the ledger is wipeable (Verified)
- `state.ts:54` and `postgres.ts:81-84`: `seed()` calls `resetLedger()`, which `delete from ledger`. `reset/route.ts:5-10` is reachable by anyone with the demo passcode (or anyone, if unset), has no role check and no stale-workspace check, and then logs `workspace_reset` into the new, empty chain. The audit history is erased, not extended.
- `hash.ts:29-37` `verifyChain` has no external anchor. Truncating the tail, or rewriting the whole chain from genesis, verifies cleanly. Anyone with DB write access can recompute every hash.
- Hash input (`hash.ts:18`) omits `prevHash` from the stored payload but includes it in the digest; fine. `canonical` maps `undefined` to `null` at the top level only; ordinary JSON, no defect found.
- `compute/index.ts:471`: `inputHash` is truncated to 16 hex chars (64 bits). Adequate against accident, not an adversary. It also omits policy and per-line weights except through `inrPerUnit`, which is reasonable but should be documented as "what the approver saw".

## Other defects and observations
- Race in `getMeta`/`seed` (`state.ts:62-69`): the `seeding` guard is per process. On serverless with several instances, two cold starts can both seed; the second `resetLedger` and `putJSON` overwrite the first. Verified for the code path; whether it happens on the live deploy is unverified. Fix with an `insert … on conflict do nothing` seed or an advisory lock.
- `FileStore.update` serialises only within one Node process (`file.ts:8-15`); `listKeys`/`getJSON` are unlocked. Fine for single-process dev, wrong if run with several workers. The comment says so; `ARCHITECTURE.md` should too.
- `deletePrefix(META)` (`state.ts:80`) on Postgres uses `like 'workspace:meta%'`, and `%`/`_` in a prefix are not escaped (`postgres.ts:49,54`). Current prefixes are constant, so no live bug.
- Scalability: the whole workspace (documents, overrides, fx, awards, outbox) is one JSON row at `workspace:meta`, rewritten on every change, with `select … for update` serialising all writers. Fine for one RFQ and a few users, a hard ceiling beyond that. `getState` fans out one query per document (`state.ts:88-93`). `files.bytes` as `bytea` is fine at this size.
- No schema versioning: `Meta.version` is stored but never read, so there is no migration path for the JSON blobs. Opinion: add a check before the first schema change.
- Rate limiting (`view.ts:23-32`) is per-instance memory keyed on a client-supplied `x-forwarded-for`. It does not protect paid Claude calls on a multi-instance deploy. The doc comment calls it best-effort, which is honest. The spend cap should live at the API key.
- Error handling: `Body.safeParse` and zod give clean 400s, and `req.json().catch` is used consistently, which is good. Unvalidated ids: `supplierId`, `rfqLineId`, `questionId` are `z.string()` and only line ids are checked against the RFQ for two decision kinds (`review/route.ts:38-40`). `accept_value` and `reject_value` can therefore store overrides for non-existent suppliers or lines. Storage-only impact, but the ledger will faithfully record junk. `actor` is truncated to 60 characters but otherwise free text that is reflected into ledger subjects and the Claude prompt (`clarify/route.ts:59`), a minor prompt-injection and log-forgery path.
- Observability: no request logging, correlation id, or metrics. The ledger is the only trace, and failures of the ledger write itself are invisible. Opinion: acceptable for a demo; add structured logs on 4xx/5xx and ledger failures.
- Complexity: the `Store` abstraction, the dual backends, and the idempotency handling are justified. The `accept_alternative` Quality sign-off regex on free-text reason and actor (`review/route.ts:78-81`) is a heuristic dressed as a control and is the one piece I would call unnecessary or misleading.

## Strongest counter-argument

"This is a demo with a stated stand-in for auth (D11, `view.ts:35-38`). Hardening headers and ledgers is out of scope, and over-engineering it would hide the thing being judged, which is the comparison logic and the workflow." That is largely right. The hash chain, `inputHash` stale gate, in-transaction duplicate guards and honest comments show the right priorities. The reply is narrow: the problems above cost little to fix (one transaction, one id, one fail-closed flag) and the artefact is explicitly sold as an audit trail, so its claims should survive a reviewer who runs `curl -H "x-role: approver"`.

## Ranked recommendations
1. **Fail closed and bind identity server-side (small).** Refuse writes when `DEMO_PASSCODE` or `APPROVER_PASSCODE` is unset in production. Issue a signed session (cookie or token) after passcode entry that carries role and actor, and drop `x-role` and `x-actor` as input. Use constant-time comparison. Put the GET routes behind the same check. This closes finding 1, including the self-approval bypass.
2. **Make state change plus ledger one unit (medium).** On Postgres, run `kv` update and ledger append in one `sql.begin`, and move the `inputHash` check inside it. Replace index-based undo with an override id. Reject unknown supplier, line and question ids against the RFQ and supplier seeds. Closes finding 2.
3. **Make the ledger genuinely append-only (small to medium).** Stop `resetLedger` deleting history: on reset, append a `workspace_reset` event and start a new epoch label, or require the approver role. Publish the head hash somewhere outside the database (the export file, or the UI) so truncation is detectable. Revoke `delete` on `ledger` for the app's DB role. Closes finding 3.

Opinion on priority: do 1 first, since it is the cheapest and the one a reviewer will test.
