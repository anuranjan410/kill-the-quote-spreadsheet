# Code review findings (21 Dec 2026)

A separate review agent read `src/` and reported 12 findings. Each was checked against the code before acting. The browser test (`tests/e2e/demo-path.spec.ts`) found one more bug.

## Fixed (with a test where one fits)

| Finding | Fix | Test |
|---|---|---|
| Lead time "6 weeks" was read as 6 days; a range took the fast end | `leadTimeDays()` converts weeks and months, takes the slow end, and returns nothing when no unit is given | `tests/unit/qualify.test.ts` |
| An award with no lines could be submitted | Gate: "This scenario awards no lines" | `tests/security` |
| An award could include suppliers that had not passed qualification | Gate: submit needs `qualification: pass_only` | `tests/security` |
| The stale check ignored MOQ, freight, discounts and RFQ quantities | All of them are now in the input hash | (covered by the STALE test path) |
| Two concurrent approve/reject calls could both succeed | Status is re-checked inside the store update | none (race) |
| A malformed export link returned a 500 | It returns a 400 | none |
| The export route imported from another route file | Schema moved to `src/lib/award/params.ts` | tsc |
| **Found by the e2e run:** after the FX approval, "Select open items" picked 32 MetroPack items and the server rejected the request (cap 20) with an unclear error | Cap raised to 60 with a plain error message. The email groups issues of one kind into one question. Item titles show the real reason ("read from a photo") instead of the FX note | `tests/e2e` step 4 |

## Not fixed: demo limits, stated in the decisions note

1. **Roles are a dropdown, not logins.** The server trusts the `x-role` and `x-actor` headers. Anyone with the demo passcode can act as the approver, so "submitter cannot approve" only holds against honest use. Production would take the role from single sign-on.
2. **Reset clears the ledger and the awards.** This is useful for a demo. In production the ledger would be append-only and a reset would be impossible.
3. **A buyer can override a mandatory qualification answer** with a reason. It is ledgered, but no approver signs it off. In production this needs a second person.
4. **Per-piece quotes on set, roll or sheet lines** are taken as per RFQ unit without a caveat. All 144 final values match the answer key today, but a "per piece" quote on a 2-piece set would be understated.
5. **The what-if USD price is parsed back from the formula text**, rounded to 3 decimals. It is labelled hypothetical and cannot be submitted.
6. **The grounding check is loose:** small numbers count as grounded easily, so a missing "ungrounded" warning is weak evidence.

Also noted, not changed: there is no rate limit on document processing; it uses the cache, and the passcode guards it. The read-only routes (state, ledger, export, file previews) are open even when a passcode is set.
