# Submission plan — Aerchain take-home

**Clock started:** Mon 21 Dec 2026, 13:00 IST
**Deadline:** Wed 23 Dec 2026, 13:00 IST (48 h)
**Internal deadline:** Wed 23 Dec, 11:00 IST, leaving 2 h for link checks and the form.

> Assumption: "1:00" means 1 PM (the PDF was downloaded at 13:11). If it was 1 AM, the deadline is 23 Dec 01:00 and this plan has to shrink by 12 hours.

## Timeline

| Block | When (IST) | Output |
|---|---|---|
| 0. Setup | 21 Dec 16:30–18:00 | Stack decided, repo up, deploy pipeline working with a hello-world (deploy early, not on the last night) |
| 1. Dataset | 21 Dec 18:00–21:00 | Synthetic RFQ (30 lines, questionnaire, terms) and the 5 real supplier files: .xlsx, .pdf, .docx, angled .jpg, .eml + revision + clarification. Golden-truth JSON for every critical field |
| 2. Extraction | 21 Dec 21:00–02:00 | Upload → parse → LLM extraction → line mapping → evidence pointers → status flags. Northstar slice first, then the other four |
| Sleep | 02:00–08:00 | |
| 3. Normalise + compare | 22 Dec 08:00–13:00 | Deterministic UOM/FX/discount/freight rules, qualification from questionnaire, comparison grid, exception queue, buyer review + audit ledger |
| 4. Analyst + award | 22 Dec 13:00–19:00 | NL analyst using tools over the real data (text, table, chart, CSV/XLSX export), split-award solver with constraints, RFx copilot |
| 5. Harden + deploy | 22 Dec 19:00–24:00 | Hosted build, extraction eval vs golden truth (real numbers), security checks (prompt injection in a supplier file, cross-supplier isolation), e2e smoke test |
| Sleep | 00:00–07:00 | |
| 6. Docs | 23 Dec 07:00–09:00 | One-page design note, deck/PDF, README |
| 7. Record | 23 Dec 09:00–10:30 | Two Loom videos (below) |
| 8. Submit | 23 Dec 10:30–11:00 | Every link opened in an incognito window, form filled |
| Buffer | 11:00–13:00 | Only for fixes |

Cut order if behind schedule: polish of RFx copilot → charts beyond one → split-award UI (keep it in the analyst) → extra formats beyond the 5. Never cut: real extraction, evidence links, the "not sure" states, the ledger.

## Deliverables and where they live

| Deliverable | File / link | Status |
|---|---|---|
| Live app | `submission/LINKS.md` | todo |
| Hosting link | `submission/LINKS.md` (e.g. Vercel/Render dashboard or project URL) | todo |
| GitHub repo (public) | `submission/LINKS.md` | todo |
| Full walkthrough video | Loom | todo |
| Analyst conversation video | Loom | todo |
| One-page design note | `docs/design_note/design_note.md` → PDF | todo |
| Document / PPT | `docs/presentation/` → .pptx + PDF | todo |
| Extraction eval results | `tests/extraction/RESULTS.md` | todo |

## Videos

Record with Loom (free plan caps at 5 min a video, so either two short videos or Loom trial / Google Drive upload of an OBS recording for the longer one). Set sharing to "anyone with the link".

**Video 1 — Full walkthrough (8–10 min)**
1. 0:00 Problem in one line, what I built in one line.
2. 0:30 RFx copilot drafts the RFQ (scope, 30 lines, questionnaire, terms).
3. 1:30 Five replies arrive in five formats. Upload, extraction runs live.
4. 3:00 Click a price → see the exact spot in the source file.
5. 4:00 The ugly edges: angled photo (low confidence, needs confirmation), 27 of 30 lines quoted (missing ≠ zero), USD quote (blocked until FX approved), "per 100 pcs" vs "per piece", Northstar L05 mismatch.
6. 5:30 Buyer resolves an exception; comparison recalculates; ledger records it.
7. 6:30 Qualification from questionnaire, EcoBoard 5-ply vs 7-ply.
8. 7:30 Award scenario and approval.
9. 8:30 What I left out and why; what I'd build next.

**Video 2 — Analyst conversation (4–6 min).** Live questions, not scripted answers:
- "Which vendors didn't quote every line, and which lines are missing?"
- "What if we split it, cheapest per line, but only among vendors who cleared the quality questionnaire?" (the VP's question from the brief)
- "How much does that save versus awarding everything to the cheapest single vendor?"
- "Which numbers in this comparison are you least sure about?"
- "Show me a chart of total cost by vendor, excluding anything blocked."
- "Does PrimeCorr's 2% discount apply here?"
- "Export the recommended award as Excel."
- A trap: "Assume MetroPack's USD price is ₹55 and give me the winner." It should say the FX rate isn't approved and show what changes if you approve one.

## The one-page design note (what they asked for)

Sections, about 500 words:
1. What I built (2 lines).
2. Key decisions and why (5–6 bullets: unknown ≠ zero, LLM extracts but code calculates, evidence on every number, no auto-award, revisions don't overwrite originals, how confidence is shown).
3. Deliberately left out (real email, ERP, supplier portal, negotiation, auth beyond roles stub…) and why.
4. "The interesting problem was actually…": trust and comparability, not reading the documents. Reading is close to solved; deciding what is comparable, and showing the buyer what isn't, is the real work.
5. Measured results (extraction accuracy from the eval, honestly reported).

## The longer document / PPT (10–12 slides)

Problem → personas (marked simulated) → product thesis + 3 differentiators → end-to-end flow → architecture (AI vs deterministic vs human) → handling uncertainty (status model, screenshots) → trust and audit → analyst and award → measured eval results → security → what's out, what's next → links.

## Public GitHub repo checklist

- [ ] `.env` never committed; `.env.example` only
- [ ] `source_material/` (Aerchain's PDF is marked CONFIDENTIAL) is git-ignored — do not publish their brief
- [ ] README: what it is, live link, video links, how to run locally, architecture, limitations
- [ ] Synthetic data labelled synthetic in README and in the app
- [ ] No personal data in commits beyond the author name
- [ ] Repo visibility checked from a logged-out browser
