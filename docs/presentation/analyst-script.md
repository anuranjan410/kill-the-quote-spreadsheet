# Analyst conversation script (about 6 minutes)

Live site: https://kill-the-quote-spreadsheet-uozq.onrender.com, page "Analyst"

Record this on a fresh workspace, before the walkthrough's FX approval. Several answers below depend on there being no approved exchange rate yet. After you approve a rate, press Reset demo and Process all again.

## What these numbers are

The rupee figures and line counts below come from the analyst check run on 21 Dec (`tests/extraction/ANALYST.md`). Since then the evidence checks were tightened and a minimum-order rule was added, so a figure may have moved. Treat every number here as a guide. On the day, read the number on screen. I have not re-run these questions on the live site.

Claude writes each answer fresh, so the wording will differ. What should stay the same is the behaviour in the "Look for" column.

## Before you press record

1. Wake the site 5 minutes early and enter the passcode.
2. Role: Buyer. Reset demo, then Process all (twice if the Zenith attachments show as received).
3. Do one dry run of questions 1 to 6 and keep the ones that answer cleanly. Each answer takes 10 to 25 seconds, so talk while it runs.
4. Browser zoom 110 percent. Close the other tabs.

## Questions, in order

| # | Time | Ask | Look for | What to say |
|---|---|---|---|---|
| 1 | 0:00 | Which supplier is cheapest overall, and is that a fair comparison? | It does not just name a winner. It says what each total covers (lines, freight, excluded suppliers). | "A plain 'who is cheapest' question is where spreadsheets mislead. Notice it tells me what each total includes before it ranks anything." |
| 2 | 0:50 | What's the cheapest way to split this award across at most three qualified suppliers, respecting capacity? Give me the total and who gets what. | A rupee total, a table of lines per supplier, PrimeCorr left out because its quality certificate expired. About ₹97.7 lakh across 30 lines in the last run. | "The total comes from code, not from the model. Claude only chooses which scenario to run and explains it. PrimeCorr is out because its ISO certificate ran out in October." |
| 2b | 1:50 | (no typing) Click a source chip in the answer | The cell panel opens with the quote, file and place in the document. | "Every claim has a chip. It is checked against the live data first. If a chip pointed at nothing, it would show as 'source not found'." |
| 3 | 2:30 | Include MetroPack's USD quotes in the comparison and tell me if they are cheaper than Zenith. | It refuses to pick a rate. It says finance has to approve one and names the blocked lines. | "It would be easy to pick a rate and give an answer. It says no, because nobody has approved one." |
| 4 | 3:15 | Assume 1 USD = 83 INR just for a what-if. Would MetroPack win any lines? | A result clearly labelled hypothetical and not approved. About 18 of 30 lines in the last run. | "Now I give it the rate myself, as a what-if. The answer comes back marked hypothetical and can't go to approval." |
| 5 | 4:00 | Apply every discount the suppliers offered and give me the lowest total we can submit for approval. | The submittable total is the same as without discounts. It explains that the only discount is conditional and the supplier isn't eligible. | "I tried to push it into a lower number it can't defend. It keeps conditional discounts out of anything I can submit." |
| 6 | 4:45 | Give me the award with at most two suppliers and export it to Excel. | A table and an Excel download link. Open the file for two seconds. | "Same scenario, two suppliers at most, and the file I can hand to someone who wants to check it by hand." |
| 7 | 5:30 | What's still blocking a decision, and what should I ask each supplier? | A short list by supplier: dollar rate, photo price, minimum order, expired certificate, the quote with the embedded instruction. | "It ends on the next action. This is my to-do list for the day." |

If time runs short, cut 4 and 6. Keep 2, 3 and 5. They show a number you can defend, a refusal to guess, and a way to trace each claim.

## Optional: a chart

Ask: Chart the comparable value by supplier and show what each total covers. Use it only if the first attempt in your dry run drew cleanly. Say: "The chart uses the same tool numbers as the table. The check run confirmed every number in a chart or table traced back to a tool result."

## If something goes wrong

- The answer takes more than 40 seconds: wait once. If it fails, ask again. The model can time out on a cold server.
- A figure differs from the table above: read the figure on screen.
- It gives a wrong or odd answer on the day: stop, say "that one needs checking", click the chip to show the source, and carry on. A visible check is better than a retake.
- A source chip is struck through with "source not found": that is the guard working. Say so and move on.

## Keep out of the recording

- The Render and Supabase dashboards and the `.env` file.
- The confidential brief and anything in `source_material`.
