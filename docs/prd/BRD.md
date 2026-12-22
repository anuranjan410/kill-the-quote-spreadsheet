# Business requirements: Quote Desk

Status: prototype, 22 Dec 2026. Written for a product take-home, so the figures here are assumptions to test, not results.

## 1. Business context

A manufacturer buying packaging runs RFQs with several suppliers. Quote comparison is manual, slow, and hard to defend after the fact. The decision at the end can be large, so the cost of a wrong number is larger than the cost of the time spent.

## 2. Business objectives

| Objective | Why it matters |
|---|---|
| Shorten the time from replies to a decision | Procurement staff spend that time on retyping, not on negotiation |
| Cut the chance of an unnoticed wrong number | One wrong unit or currency can change which supplier wins |
| Make an award defensible | The approver and auditors need to see where each figure came from |
| Keep suppliers' data separate | A leak between competing suppliers would damage trust |

## 3. Scope

In scope for the prototype: drafting an RFQ, reading replies in five formats, one comparison, exception handling, plain-language questions, an award with approval, and an audit log.

Out of scope: real email, real sign-in, several RFQs at once, supplier-facing screens, integration with an ERP, learning from past events.

## 4. Stakeholders

| Stakeholder | Interest |
|---|---|
| Buyer | Less retyping, faster comparison, clear next steps |
| Finance approver | Confidence in the number being approved, control over exchange rates |
| Category head | Consistent process across events |
| Suppliers | Clear, specific questions about their own quote |
| Internal audit | A record of who decided what, and on what evidence |

## 5. Business rules

1. Claude reads documents and writes language. Code does all arithmetic.
2. No price is shown as checked unless code found the number in the supplier's text.
3. A foreign-currency price is not converted until a finance approver approves a rate, a source and a date.
4. A supplier that fails a mandatory question cannot win a line without a logged override.
5. A conditional discount is never part of a recommendation.
6. An award needs a second person, the approver, before it counts.
7. An award is stale when its inputs change after submission.
8. Everything that changes state is recorded.

## 6. Benefits (hypotheses)

| Benefit | Basis | Status |
|---|---|---|
| Hours saved per event | The prototype turns twelve documents into a comparison in minutes, using stored readings | Not measured on real events |
| Fewer wrong awards | Unit, currency and missing-line errors are flagged by rule | Not measured |
| Easier approval | The approver sees how much of the value code checked | Qualitative, from the demo only |

No benefit figure in this document comes from real use.

## 7. Costs and constraints

| Item | Detail |
|---|---|
| Hosting | Render free web service plus a Supabase free Postgres project. The free server sleeps after 15 minutes idle. |
| Model | Claude through the Anthropic API. Each new document reading costs a model call. Readings are cached by file hash. |
| Demo protection | A demo passcode on writes and Claude calls, and per-minute limits |
| Data | All synthetic. No personal data. |

## 8. Assumptions

- Buyers are willing to review a short exception list in exchange for not retyping.
- Suppliers will keep replying in whatever format they use today.
- A finance approver wants to own the exchange rate decision.

## 9. Acceptance

The prototype is accepted for the demo when the walkthrough in `docs/presentation/walkthrough-script.md` runs end to end on the live site, and the checks in `docs/TESTING_GUIDE.md` pass.
