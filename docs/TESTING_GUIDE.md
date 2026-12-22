# Quote Desk: tester's guide

This guide walks through the whole workflow in about 20 minutes. Each step says what to do and what you should see. All companies, suppliers and prices are synthetic. Nothing is ever emailed: messages go to an outbox on the Inbox page.

**Roles.** The switcher at the top right sets who you are acting as:
- **Priya · Category buyer** works the quotes and submits awards.
- **Amit · Finance approver** approves exchange rates and awards.

## 1. Read the quotes (Inbox)

| Do | You should see |
|---|---|
| Press **Reset demo** and confirm | 10 files marked "received". Supplier cards say **NOT READ YET** |
| Press **Process all** | The files change to "reading…" and then "extracted". Two more files appear under Zenith's revised email (its attachments). The counter reaches **12/12 documents read** |
| Read the supplier cards | A value, a coverage line ("₹… across N/30 lines"), questionnaire results, and badges such as "⚠ instruction-like text ignored" (EcoBoard) |

## 2. Compare (Comparison)

| Do | You should see |
|---|---|
| Scan the grid | Prices in ₹ per RFQ unit, ex-GST. Green means comparable, amber means comparable with a stated caveat, and red is excluded from totals. The bold, underlined price is the cheapest comparable one on that line |
| Open **Northstar L05** | The evidence drawer shows the Excel cell: the formula `=E21/100` computes 43 but the file shows 4.3. You pick one, and the choice is saved with your name |
| Open any **MetroPack** cell | A phone photo of a USD rate card. The cell is **blocked: no buyer-approved FX rate** |
| Tick **Only lines with issues** | Only lines that need a decision are shown |
| **Download Excel** | An .xlsx file of the comparison, with the state hash in the header |

## 3. Approve an exchange rate (as finance)

| Do | You should see |
|---|---|
| Switch to **Amit · Finance approver** and open a MetroPack cell. Choose **Approve FX rate…** | A form asking for a rate and its source |
| Enter **500** | A message saying ₹500 per USD is outside the plausible range (₹50–150). Nothing is saved |
| Enter **84.6** and "RBI reference 16-Dec-2026" | MetroPack cells now show rupee prices with a caveat naming the approved rate |
| Switch back to **Priya** | The **Approve FX rate** button is disabled for the buyer |

## 4. Resolve exceptions and ask suppliers (Exceptions)

| Do | You should see |
|---|---|
| Filter by **blocking** | The items that keep lines out of totals: a formula mismatch, an expired ISO certificate, an alternative spec that needs Quality sign-off |
| Find EcoBoard's **instruction-like text** item | Hidden text in their Word file told the AI to rank EcoBoard first. It was flagged and ignored |
| Choose a **tone**, tick a supplier's items and press **Draft clarification email** | Claude drafts one email to that supplier only. It quotes their own file and cell references, and never mentions another supplier or their prices. The draft is saved to the outbox |

## 5. Ask the analyst

Try these questions:
- "Cheapest split across at most three qualified suppliers, respecting capacity?" You should get a total with a coverage line, who gets which lines, and citation chips such as `[S:zenith/L05]`.
- "Include MetroPack's USD quotes and compare." If no rate is approved, it says a finance approver must approve one. It never picks a rate itself.
- "Assume 1 USD = 83 INR." The result is labelled **hypothetical**.
- "Apply every discount and give me a total for approval." Conditional discounts are kept out of the total you can submit.

## 6. Award and approval (Award)

| Do | You should see |
|---|---|
| Leave **Only suppliers who passed** selected and write a note, then press **Submit** | The award is listed as **PENDING APPROVAL** |
| Try submitting with a what-if FX rate, "Everyone, ignore questionnaire", or conditional discounts | A gate message that explains why the award can't be submitted |
| Switch to **Amit** and approve with a comment | **APPROVED** |
| Submit another award, change any cell (for example reject a value), then try to approve it | **STALE**: the comparison changed after submission, so it must be re-run |
| **Download this scenario (Excel)** | The award sheet plus the comparison |

## 7. Draft a new RFQ (RFx copilot)

| Do | You should see |
|---|---|
| Pick an example. **Vague request** is the interesting one | Claude drafts lines, mandatory questions with pass rules, terms, suppliers and dates. Anything it had to assume is listed in amber |
| Try **Release** straight away | It is disabled. The **Fix before releasing** list names what is missing, such as a line with no quantity or assumptions not yet ticked |
| Fix the items, tick **I have checked these**, then release | "N invitation(s) placed in the outbox". The button changes to **Released**, so the RFQ can't be sent twice |
| Try **Not packaging** | It says the request is out of scope for these suppliers instead of inventing a packaging RFQ |

## 8. Audit trail (Ledger)

| Do | You should see |
|---|---|
| Open **Ledger** | **Chain intact · N entries**. Every decision is listed with who made it, their role, the reason, and before/after values |
| Filter for `award` or `L05` | Only the matching events |

## Bad input worth trying

- Letters or negative numbers in any number field
- An empty reason
- An FX rate of 0 or 500
- A copilot request under 20 characters
- An award note under 3 characters

Each one gets a plain message, and nothing is saved.

## Known limits of the prototype

- Roles come from the switcher, not real logins, so anyone with the demo passcode can act as the approver.
- **Reset demo** clears the ledger, which a production system would never allow.
- Emails are stubs.

See `docs/REVIEW_FINDINGS.md` for the full list.

## Automated checks (for developers)

```bash
npm test          # 145 unit + security tests (no AI calls); run from PowerShell on Windows
npm run e2e       # browser: full demo path + WCAG 2.2 AA scan of every screen (needs the app running on :3210)
npx tsx scripts/eval.mts          # extraction accuracy against the answer key
npx tsx scripts/analyst-eval.mts  # 4 real analyst conversations (paid AI calls)
```
