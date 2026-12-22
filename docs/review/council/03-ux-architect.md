# Council seat 03: Enterprise UX/UI architect

Scope: `src/components/ui.tsx` (Shell, nav), `src/app/compare/page.tsx`, `src/components/cell-drawer.tsx`, `src/components/workspace.tsx`, and screenshots 01–10 in `docs/presentation/screenshots/`. I did not open the live site, so loading and error behaviour is judged from code only.
Labels: **Verified** = seen in a screenshot or in code. **Opinion** = my judgement.

## Position
Opinion: the interface is credible and unusually honest for a prototype. It has a single trust vocabulary (green, amber, red plus a word), a per-cell evidence trail, and a persistent synthetic-data banner. Its main weakness is hierarchy and flow. It reads as seven equal tabs of dense text, not as a procurement workflow with one next action. For a buyer who must award by a deadline, the product should lead with "what stops me awarding" and demote the AI explanation prose. It is a strong prototype, not yet an enterprise-grade workbench.

## Top 3 findings
1. **Flat navigation, no workflow order or progress.** Verified: `NAV` in `ui.tsx` lists seven peer items (Inbox, Comparison, Exceptions, Ask the analyst, Award, RFx copilot, Ledger). RFx copilot sits after Award although it is the first step of the process. Only Inbox carries a badge. Screenshots 01 and 09 show the same bar on both. Opinion: group the bar as Source → Review → Decide → Audit, with Copilot and Analyst as helper tools. Add a "next step" strip showing Resolve 4, Check 4, FX, Award.
2. **Inbox is text-heavy, and the to-do panel is split from the data.** Verified (01-inbox): the to-do card is good, but supplier cards run to long AI document summaries, with large blank gaps where cards have different heights (Northstar). The totals sit at the bottom of each card instead of the top. Verified: the 4-column grid leaves an empty cell. Opinion: lead each card with value, coverage and status in a fixed header, and collapse the document summaries.
3. **The comparison table and drawer carry more words than a grid should.** Verified (02, 04): the "blocked, quoted in USD…" strings are truncated mid-sentence (`truncate` in `compare/page.tsx`). "(lowest, but not eligible)" repeats in about 14 cells and adds noise to the amber column. The cheapest-eligible marker is bold plus underline only (`font-bold underline`), which is a weak signal. The drawer shows the same fact three times: the chip, the Blocked badge plus a duplicate "blocked", and then the reason, caveat and Excel check boxes (04). The drawer has two stacked "blocked" pills (`TrustChip` plus `Badge`). The "How this number was made" content is excellent, but the decision buttons sit below the evidence, off screen at 1440×900 height. Opinion: pin a decision footer inside the drawer.

## Strongest counter-argument
Verbose, repeated explanation is the product's point. A buyer is signing off on money from AI-read documents, so redundancy (reason in the cell, trail in the drawer, formula check) builds trust and survives audit. Cutting words risks hiding the very assumptions that make the numbers safe. Also, the evidence and decision order was a deliberate choice (comment in `cell-drawer.tsx`: "after the evidence, so the buyer sees the source before deciding"). My answer: keep the content and change its layering. Put the one-line verdict and the action first, and keep the rest one click away.

## Ranked recommendations
1. Make the drawer decision-first. Sticky header with the verdict (one chip, not two), then a sticky action footer. Keep the evidence trail and source in scrollable tabs. (`cell-drawer.tsx`)
2. Re-order the nav into a workflow and add a progress/next-action bar visible on every page. Move RFx copilot to the front, and Analyst to a floating side panel or a utility. (`ui.tsx` Shell)
3. Reduce comparison noise. Replace the repeated "(lowest, but not eligible)" text with a small icon and legend. Add a visible "lowest eligible" marker (a star or pill, not just underline). Give the truncated cells a full tooltip. Offer a compact density toggle and a frozen first column. (`compare/page.tsx`)

## Accessibility (Verified from code)
Good: `aria-current`, `role="dialog"` with `aria-modal`, Escape closes, focus moves in and returns to the opener, sr-only labels on grid cells, `scope` on table headers, state shown as icon plus word, and `Problems` uses `role="alert"`.
Gaps:
- The drawer does not trap focus (no trap or `inert` on the background; a `grep` for `focus-trap|inert` found none).
- `window.prompt` is used for the passcode and the finance PIN (`workspace.tsx`). It is inaccessible, cannot be styled, is easy to miss, and is a weak pattern for a security step.
- Loading is a plain line of text (`Ready` in `ui.tsx`) with no skeleton and no `aria-live`.
- The workspace error banner has no retry button.
- The ghost "Close ✕" button has no explicit accessible name beyond its text.
- Text is `text-xs` and `text-slate-600` on tinted backgrounds in many places (amber on amber); contrast is unmeasured (**unverified**).
- Opinion: the pale-green, amber and pink cells rely on subtle tints, so a colour-blind user depends on the text only.

## Responsive behaviour
Verified from code: the table is `min-w-[1100px]` inside a scroll box, so below about 1100px it scrolls sideways. The drawer is `max-w-2xl` and full width on small screens. The nav wraps (`flex-wrap`). I checked no breakpoint-specific screenshots, so mobile layout is **unverified**. Opinion: the target user is a desktop buyer, so this is acceptable, but the sticky header plus 9rem offset consumes height on a laptop.

## Empty, loading and error states
Verified: `Empty` component exists (dashed box); the analyst and copilot screens (09, 10) have good starter prompts and a disabled button with a character counter. Loading is text only. Errors are a rose banner with no recovery action. Opinion: add skeleton rows for the table, and retry on the error banner.

## Branding and IP
Verified: the persistent amber banner says all data is synthetic and emails are not sent. The "Acting as (demo)" selector makes the role switch explicit. No third-party logos or brand assets appear in the screenshots. The look is IBM Plex plus slate neutral, generic and original. Opinion: this is safe. Keep the product name "Quote Desk" and avoid any wording that suggests it is an official product of a named company. The "(fictional)" tag in the inbox header does that job well. One risk: the analyst page says "Claude answers…", and the ledger shows model IDs. That is accurate, but it ties the prototype to a vendor's name in the UI.

## Per-screen one-line problems
| Screen | Problem |
|---|---|
| Dashboard / inbox | Long AI summaries and uneven card heights bury the numbers; no ordering by what needs action. |
| RFx copilot | Last in the nav though it is step one; the example chips are good, but there is no sign of what the output will look like. |
| Comparison | Repeated "(lowest, but not eligible)" and truncated "blocked" strings make a 30×5 grid noisy; the best-price marker is weak. |
| Evidence drawer | Duplicate "blocked" chips and stacked reason boxes; the decision buttons are far down; no focus trap. |
| Exceptions | Long unstructured list (42 items); severity filters are chips with no counts per supplier; no bulk "mark reviewed". |
| Analyst | Empty state is clean, but the answer layout, citations and error states are not shown in any screenshot (**unverified**). |
| Award | Left-hand controls cause a long form; the headline total is clear, but the runner-up column is faint grey and the notes read as a dense log. |
| Ledger | Raw `doc:` identifiers and truncated hashes are meaningful to engineers, not to a buyer; no filter chips by action type. |
