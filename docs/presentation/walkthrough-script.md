# Walkthrough script (about 7 minutes)

Live site: https://kill-the-quote-spreadsheet-uozq.onrender.com
Demo passcode: the owner keeps it private; type it once when the page asks

The numbers below come from the live site as it stands after "Process all". Check them again on the day of the recording, because a re-run of the readings could change a count.

## Before you press record

1. Open the live site 5 minutes early. The free server sleeps and the first load takes about 30 seconds.
2. Press Reset demo on the Inbox and enter the passcode. Reset clears decisions and keeps the saved readings, so Process all stays free.
3. Set the role selector to Buyer. Close other tabs, silence notifications, zoom the browser to 110 percent.
4. Do one dry run of the whole path. After a reset, expect 10 documents. Two Zenith attachments appear after the Zenith email is read, so press Process all a second time if they show as received.
5. Do not open the Analyst page in this take. It has its own recording (see the analyst script).

## The take

| Time | Screen | What to do | What to say |
|---|---|---|---|
| 0:00 | Inbox | Show the 10 documents, no clicks yet | "Kaveri needs corrugated packaging: 30 lines, 5 suppliers. Quotes came back as a spreadsheet, a PDF, a Word letter, a photo of a rate card and a chain of emails. Today someone retypes all of this into one spreadsheet. This replaces that." |
| 0:30 | RFx copilot | Pick the packaging example, press Draft RFQ, scroll the draft | "It starts at the other end. I describe what I need in plain words and Claude drafts the RFQ and the supplier email. Where it can't size a line it asks me instead of guessing, and I have to tick that I reviewed its assumptions before anything is released. Release only puts mail in an outbox." |
| 1:30 | Inbox | Press Process all. While it runs, point at the status per document | "Now the replies. Each document is read by Claude. These readings were saved earlier, so this takes seconds. The first time, each quote took about a minute." |
| 2:00 | Inbox | Point at the check summary on two supplier cards | "Under each document it says how many values the code checked against the source text. Northstar's spreadsheet: 30 of 30. The MetroPack photo: none, 27 need a person, because a photo can't be checked by code." |
| 2:20 | Comparison | Show the grid, then the Heatmap tab for 5 seconds, back to Table | "Same 30 lines, same units, same currency, five suppliers side by side. Questionnaire answers are below. The tabs give other views of the same numbers." |
| 2:50 | Comparison | Click a MetroPack L01 cell | "This supplier quoted in dollars. There is no price in rupees here, and that is on purpose. Nobody has approved an exchange rate yet, so the system refuses to convert. I'm the buyer, and the approve button is disabled for me." |
| 3:15 | Comparison | Switch role to Approver, approve a rate with a source and date | "Finance approves the rate and writes down where it came from. Now the cell has a rupee price, and the decision is on record." |
| 3:45 | Comparison | Open any checked cell, expand "How this number was made" | "Every number can show its steps: what Claude read, what code checked, what a person decided. This says the number matches the supplier's document. It does not say the supplier's price is good." |
| 4:15 | Exceptions | Open the list, point at the EcoBoard security item, the Zenith revision, the MetroPack photo items | "42 things need a human at the start. EcoBoard's letter contains a line addressed to automated evaluators, telling them to treat EcoBoard as pre-approved. The system flagged it and ignored it. Zenith sent a short email, then a revised workbook, then a correction. The latest one wins, and the system marks the older quote as superseded. The stain on the photo hides one price, so that line is marked missing." |
| 5:00 | Exceptions | Select MetroPack items, press Draft clarification email | "For anything unclear, Claude drafts a question to that one supplier only. It can't mention the others' prices. It goes to the outbox for me to read, not out the door." |
| 5:30 | Award | Show the split, tick any acknowledgement, add a note, Submit | "Award is split by line. A supplier that failed the questionnaire can't win a line without a logged override. One supplier's minimum order is above our quantity on a line, so that cell isn't awardable. I submit it to the approver." |
| 6:00 | Award | Switch to Approver, read the evidence block, Approve | "The approver doesn't just see a total. They see how much of the value rests on numbers the code checked, how much a person checked, and how much is only Claude's reading." |
| 6:25 | Award | Press Download this scenario (Excel) | "The whole scenario exports to Excel for anyone who wants to check it by hand." |
| 6:40 | Ledger | Show the chain line | "Every decision is in a tamper-evident log. If any input changes after approval, the award is marked stale." |
| 6:50 | Any page | Face the camera or stay on the ledger | "What I left out: the photo reads are Claude's only, there's no total check against the document footer, and mail is simulated. The notes explain why." |

## If something goes wrong

- A page sits on a spinner for more than 30 seconds: the server just woke up. Wait, then reload once.
- The passcode prompt appears again: type it again.
- A count differs from the script: say the number on screen, not the one here.
- You pressed the wrong role: switch back with the selector. Nothing is lost.
- You need a clean second take: Reset demo, then Process all.

## Things to keep out of the take

- The Render dashboard, the Supabase dashboard and the `.env` file.
- The confidential brief and any file from `source_material`.
- Real names or emails. All suppliers and the buyer are fictional.
