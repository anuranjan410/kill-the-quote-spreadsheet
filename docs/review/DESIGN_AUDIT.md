# Design audit

Written for: the product owner and reviewers who want to know how the screens look, what was changed and what is still rough.

Method: a headed browser tour of every screen on a throwaway local copy of the demo data (22 Dec 2026), then fixes, then the same browser specs run again locally and against the live site. The styling takes cues from the public Aerchain website (colours and weight of headings, read from the page's computed styles). No logos, images or brand assets are used, and nothing here claims to be an Aerchain product.

## Design tokens

| Token | Value | Use |
|---|---|---|
| brand | #373192 | Primary buttons, active navigation |
| brand-hover | #2a2573 | Hover on brand surfaces |
| ink | #201045 | Page titles |
| page background | #f4f7fb | Body |
| status colours | emerald, amber, rose, slate | Checked, needs check, blocked, info |

The public site's light blue button colour (#3898EC) is not used for text, because white text on it fails the WCAG AA contrast ratio. Chips always carry a word. In the comparison grid, blocked and excluded cells say so in words, but a plain green cell and an amber cell with an assumption are told apart mainly by colour plus the caveat line under the price. A ten-reviewer pass flagged this as a gap against WCAG 1.4.1; it is not fixed.

## Screen by screen

| Screen | What was seen | Status |
|---|---|---|
| RFx copilot | Clear. Questionnaire and lines are readable | Fine |
| Inbox | Supplier cards have uneven heights and long AI summaries | Open, cosmetic |
| Comparison | The price grid started below the questionnaire. "(lowest, but not eligible)" repeated in many cells. Blocked reasons were cut off | Fixed: prices first, green "lowest" tag, short "(ineligible)" tag, two-line reasons with the full text on hover |
| Evidence drawer | Two "Blocked" chips for one cell. Decide area scrolled out of view. Focus could leave the dialog | Fixed: one chip, sticky Decide area, focus kept inside, tested |
| Exceptions | Readable. Long list, filters work | Fine |
| Ask the analyst | Empty below the input until a question is asked | Open, by design |
| Award | Red "Already sent" banner on load in the dev server (a double request hit the duplicate-click guard). Eligibility drop-down text is cut off in its narrow column | Banner fixed (read-only previews are exempt from the guard); the narrow drop-down is open, cosmetic |
| Ledger | Complete. Document subjects are long identifiers | Open, cosmetic |
| Passcode entry | Used a browser pop-up that shows the text typed | Fixed: in-page password dialog |

## Interaction and accessibility checks that pass

- Axe checks on seven pages and on the drawer, the heatmap and coverage views (run locally and on the live site).
- Keyboard: grid cells open the drawer, Escape closes it and returns focus, Tab and Shift+Tab stay inside the open drawer.
- One status chip per number, with a next action, so the AI, code and human steps are not blended.

## Not done

- Lighthouse performance scores (task T43) were not run.
- Mobile layouts were not reviewed; the comparison grid needs horizontal scroll below about 1100 px.
- The inbox card heights, the narrow award drop-down and the ledger subject width are cosmetic and left for later.
