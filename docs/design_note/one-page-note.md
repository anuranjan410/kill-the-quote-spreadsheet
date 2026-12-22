# Kill the Quote Spreadsheet: what I decided and what I left out

## The problem I ended up working on

I started with extraction, because that is where the buyer's three lost days go. It was the easier half. The harder part is that a buyer with about ₹1 crore to commit cannot see which numbers to believe, and a confident wrong number looks like a right one. So most of the build went into one question: for each number on the screen, what has been checked, by what, and what is left for a person?

## What I decided

Corrugated packaging, 30 lines, five suppliers, each replying in a different format (Excel, PDF, Word, a photo of a rate card in USD, an email plus a revised file). I planted traps: a stale spreadsheet formula, prices per 100 pieces, a hidden instruction aimed at AI evaluators, an expired certificate, a smudged price, a vendor who quoted 27 of 30 lines.

Claude reads and writes. Code calculates. The model never does arithmetic and never picks an exchange rate. It calls tools that do the work in code, and every number in an analyst chart is checked against a tool result.

Every extracted price carries a quote and a location, and code looks for that number in the supplier's document. A number that is not there is flagged however sure the model sounded. A number found only far from where the model said gets a weaker label and goes to a person. Photos cannot be checked this way, so they are labelled as the AI's reading.

When the system is unsure it says so and blocks the cell instead of guessing. A USD price stays out of every total until a finance approver approves a rate. A minimum order above the RFQ quantity is shown and explained, and the award skips that quote. A supplier who failed a mandatory question cannot win a line without a logged override.

There are two roles. The buyer submits an award and the finance approver signs it. The approval screen shows how much of the award's value was checked by code, confirmed by the buyer, or is only the AI's reading. If any data changes after submission the award is marked stale and cannot be approved.

## What I measured

On the synthetic set the system found all 174 quoted lines, with every price right as written, and it handled all 15 planted traps. The analyst passed 10 of 10 conversation checks. I built the data, so this shows the pipeline works on these edge cases. It does not show accuracy on real supplier documents, and it comes from one run.

## What I left out, and why

- Real email in and out. The plumbing is easy to fake and tells a reviewer little. Replies arrive through an inbox view and the RFQ goes to an outbox.
- Real sign-in. Roles are a switch with optional passcodes. A real build needs single sign-on and per-category permissions.
- A second read of photos by another model. 28 of 175 extracted lines come from the photo, and nothing but the buyer checks them today. This is the weakest spot.
- A check of each document's stated total against its own lines. It needs a prompt change and a paid re-read of everything.
- Landed cost. Freight, duties and payment terms are flagged, not added to totals, so the split is on quoted prices only.
- Learning from corrections, many RFQs at once, supplier-side screens and negotiation.

## What worries me

A "checked" label can be read as "correct". It only means the number matches what the supplier wrote. The screens say so, but a hurried buyer may not read it. I would test the wording with real buyers.
