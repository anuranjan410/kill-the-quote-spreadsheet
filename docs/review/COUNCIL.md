# Council review: findings, disagreements and decisions

Written for: the project owner, ahead of deciding what to fix before the 23 Dec submission.
Date: 22 Dec 2026. Seven seats reviewed the prototype independently. Each report is in `docs/review/council/`. Three research notes sit in `research_notes/Procurement scenario research/` (local only).

Labels: Verified means someone read the code or ran it. Opinion means judgement. I spot-checked the claims marked "checked by me".

## The seats in one line each

| Seat | Position |
|---|---|
| Product manager | The trust layer is the real product. The problem, personas and value are asserted, not tested. |
| Procurement expert | Evidence and extraction are strong. The award layer ranks on price and should not be read as a sourcing recommendation. |
| UX architect | Honest and credible, but seven equal tabs of dense text. It needs a workflow order and a decision-first drawer. |
| Solution architect | Sound for a demo. The trust boundary is weak: role, actor and approver gate are client-asserted or fail open. |
| AI reliability | The model does no arithmetic. Unverified evidence still lets a price reach an award. |
| QA | Business logic is well covered. The suite is not reproducible and several scenarios have no test. |
| CEO/CPO | Leans yes on hiring, no on investing: every proof point is self-authored. |

## Where seats agree

1. The trust layer is the strongest part: a quote and location for every number, code checks them, FX is never guessed, photo values are labelled. Five seats said so independently.
2. Nothing is validated with real buyers or real documents. All accuracy figures come from data I built. Product manager and CEO/CPO both say this plainly.
3. Soft evidence statuses do not stop an award. Checked by me: `compute/index.ts` lines 265 to 270 call `image_read`, `not_found`, `pdf_unverified` and `elsewhere` "caveat, not block". Product manager and CEO/CPO flag the photo case from the business side.
4. Approval roles are not real security. Architect and procurement expert both point at the single PIN and client-asserted headers. The design decision D11 says this is a stand-in, which is fair for a demo, but it must be said out loud.
5. Test claims need care. QA could not reproduce 119 passing.

## Checked by me

- Reset deletes the whole ledger: `store/postgres.ts` line 83 runs `delete from ledger`. Verified.
- Evidence statuses are soft: verified, see above.
- Test suite: I ran the unit tests six times with varying settings. Results alternated between 119 of 119 passing and every file failing with "Cannot read properties of undefined (reading 'config')". The same command gave both results on different runs. Cause not found. Changing the config to `import.meta.dirname` did not fix it, and neither did limiting workers. The `vmThreads` pool passed 119 of 119 in two of three full runs. Status: unresolved, so the "119 tests" claim holds only for some runs.
- README and notes errors the CEO seat found were real. I fixed three: the README live link, the document count (10 at first, 12 after a second "Process all"), and the design note's amount (about ₹1 crore, not ₹4 crore).
- Not checked: the unauthenticated `GET /api/export` claim (the architect did not read that route closely).

## Disagreements

| Topic | View A | View B | Decision |
|---|---|---|---|
| Award layer | Procurement: it ranks on price, so it should not recommend an award. | AI and PM: it is a clearly labelled scenario with caveats, enough for the brief. | Keep it, relabel it "lowest eligible price scenario", add a visible note that landed cost is not modelled. Landed cost goes to the roadmap. |
| What to fix first | UX: navigation order and a decision-first drawer. | Architect and AI: approval gate and evidence gate. | Trust fixes first. Navigation order is cheap and goes in the same pass. The drawer redesign is optional. |
| Security depth | Architect: signed sessions, one transaction for state and ledger, append-only ledger. | Counter-argument: out of scope for a demo. | Fail-closed passcodes and a ledger that survives reset are cheap and go in. Signed sessions and transactions go to the roadmap, stated honestly. |
| Verifier strictness | AI: tighten matching and re-run the eval. | Cost and risk: a re-run uses paid Claude calls and may change results two days before submission. | Defer. Write it down as a known limit. Do it only with your approval and time to compare results. |

## Proposed fix list, ranked

P0, before submission:

1. Gate the award on evidence. Block a submit when any awarded price has the status `not_found` or `pdf_unverified`. Require an explicit buyer confirmation for `image_read` values.
2. Fail closed on passcodes. When `APPROVER_PASSCODE` is unset, approval is refused. On the live site this variable is not set today, so approval is currently open to anyone. You also need to set it on Render.
3. Make `npm test` reliable, or describe the flake honestly in the README.

P1, if time allows:

4. Reset must not erase history on the live site: archive the ledger, or require a flag.
5. Add the missing tests: injection behaviour on the EcoBoard file, the logged override, ranking of exceptions, xlsx content against the screen, reload persistence, duplicate upload, no eligible supplier.
6. Move RFx copilot to the front of the navigation and add a next-action bar.
7. Relabel the award scenario and add the landed-cost note.

Roadmap, said out loud in the note: landed cost and tax, payment terms, negotiation round, split shares and tiers, signed sessions, one transaction for state and ledger, tighter quote matching with an eval re-run, a value test with real buyers.

## What I rejected

- Rewriting the architecture. No seat made a case for it.
- Replacing the regex qualification with a model call. It would move a gate from code to the model, against the trust design. A better fix is to fail closed when an answer is ambiguous.

## Research notes in short

- Labels in the notes: Verified fact, Research-supported, Hypothesis. Most competitor and document-processing vendor points rest on search summaries, not full pages, so re-check before citing.
- Verified for the three suites I could read (Ivalua, JAGGAER and Aerchain public pages): none of them publishes a method or baseline for its headline savings figures. I found no independent benchmark of AI bid extraction.
- Practice: compare at one Incoterm and named place, freeze one FX source and date and keep the original currency, and treat share caps as a policy setting, not a fixed rule.
- Gaps the research could not fill: clarification-round practice, payment-term valuation, multi-location bids, private-sector audit sources.

## Open questions for the owner

1. Do you approve the P0 changes above? Gating awards on evidence changes behaviour the demo scripts rely on.
2. Will you set `APPROVER_PASSCODE` on Render, and change `DEMO_PASSCODE` from a guessable value?
3. Do you approve a redeploy once the changes are done?
