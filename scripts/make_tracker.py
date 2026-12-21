import sys
from datetime import datetime
from openpyxl import Workbook
from openpyxl.styles import Font, PatternFill, Alignment, Border, Side
from openpyxl.worksheet.datavalidation import DataValidation
from openpyxl.formatting.rule import CellIsRule, FormulaRule
from openpyxl.utils import get_column_letter

OUT = sys.argv[1]
F = "Arial"
D = lambda d, h, m=0: datetime(2026, 12, d, h, m)

# (phase, task, output / where, owner, status, priority, due, notes)
T = [
 ("1. Problem & discovery", "Read the Aerchain brief and email; list deliverables", "PROJECT_CONTEXT.md §1-2", "Claude", "Done", "P0", D(21,14), "Brief PDF kept out of git (confidential)"),
 ("1. Problem & discovery", "Problem statement", "docs/explainer/index.html §1; spec §0", "Claude", "Done", "P0", D(21,16), ""),
 ("1. Problem & discovery", "Reframe: the real problem (comparability, reconciliation, defensibility)", "docs/explainer/index.html §3", "Claude", "Done", "P0", D(21,17), "Answers the brief's 'if the interesting problem was somewhere else'"),
 ("1. Problem & discovery", "User personas (Priya, Rahul, Meera, Amit, Sanjay)", "docs/explainer/index.html §4", "Claude", "Done", "P0", D(21,17), "Simulated, not real interviews; say so everywhere"),
 ("1. Problem & discovery", "Product ownership and stakeholder map", "docs/explainer/index.html §5", "Claude", "Done", "P1", D(21,17), "Aerchain org structure is an assumption"),
 ("1. Problem & discovery", "Market and Aerchain research (GST rate, Aerchain language)", "docs/product_strategy/research_report.md", "Claude", "Done", "P1", D(21,16), "No credible stat for bid-tab time: state as assumption"),
 ("1. Problem & discovery", "Solution options compared (6 options) and choice", "docs/explainer/index.html §6", "Claude", "Done", "P0", D(21,17), ""),
 ("1. Problem & discovery", "Council review: scope, trust policy, pitch", "spec §4 (council outcome)", "Claude", "Done", "P0", D(21,16), "Buyer, CFO, AI engineer, Aerchain PM seats"),
 ("1. Problem & discovery", "Success metrics and deliberate exclusions", "docs/explainer/index.html §9", "Claude", "Done", "P1", D(21,17), "Targets are not results until the eval runs"),
 ("1. Problem & discovery", "Glossary of terms", "docs/explainer/index.html §10", "Claude", "Done", "P2", D(21,17), ""),
 ("2. Design", "High-level design (architecture, trust model, flows)", "docs/superpowers/specs/...-design.md §1", "Claude", "Done", "P0", D(21,16,30), "Approved by you"),
 ("2. Design", "Low-level design (modules, data model, statuses, APIs)", "spec §2; src/lib/domain/types.ts", "Claude", "Done", "P0", D(21,16,30), ""),
 ("2. Design", "Implementation plan (13 tasks + review focus)", "docs/superpowers/plans/...md", "Claude", "Done", "P0", D(21,16,40), ""),
 ("2. Design", "Synthetic supplier documents (5 formats, planted traps) + answer key", "data/supplier_documents, data/golden_truth", "Claude", "Done", "P0", D(21,17), "14/14 dataset checks pass"),
 ("2. Design", "UI screen layout (dashboard, grid, evidence drawer, award, analyst)", "Built directly in the screens", "Claude", "Done", "P1", D(21,19), ""),
 ("3. Build: engine & AI", "Project scaffold (Next.js 16, TS, Tailwind, vitest)", "repo root", "Claude", "Done", "P0", D(21,16,45), ""),
 ("3. Build: engine & AI", "Store (file + Postgres) and hash-chained ledger", "src/lib/store, src/lib/ledger", "Claude", "Done", "P0", D(21,16,45), "Windows rename retry added"),
 ("3. Build: engine & AI", "Parsers: xlsx, docx, eml, pdf, image", "src/lib/ingest", "Claude", "Done", "P0", D(21,16,50), ""),
 ("3. Build: engine & AI", "AI extraction with evidence (real Claude calls)", "src/lib/extract", "Claude", "Done", "P0", D(21,17), "Real run: 12/12 documents extracted; traps caught"),
 ("3. Build: engine & AI", "Evidence verification + Excel formula check", "src/lib/extract/verify.ts, ingest/formula.ts", "Claude", "Done", "P0", D(21,16,50), ""),
 ("3. Build: engine & AI", "Revision merge, normalisation, qualification", "src/lib/compute", "Claude", "Done", "P0", D(21,16,55), ""),
 ("3. Build: engine & AI", "Award scenarios (capacity, max suppliers, baselines)", "src/lib/award/scenarios.ts", "Claude", "Done", "P0", D(21,16,55), ""),
 ("3. Build: engine & AI", "Excel export of comparison/award", "src/lib/export/xlsx.ts", "Claude", "Done", "P1", D(21,17), "Not yet run end to end"),
 ("3. Build: engine & AI", "API routes: state, process, file, preview, review, ledger, reset, award, export", "src/app/api", "Claude", "Done", "P0", D(21,17), "Type-checked; not yet called over HTTP"),
 ("3. Build: engine & AI", "Analyst agent (tool loop, tables, charts, export)", "src/lib/analyst, /api/analyst", "Claude", "Done", "P0", D(21,18,30), "Verified live: VP split question answered with 4 tool calls"),
 ("3. Build: engine & AI", "Supplier clarification email drafts", "/api/clarify", "Claude", "Done", "P1", D(21,18,30), "Verified live: MetroPack email cites its own file only"),
 ("3. Build: engine & AI", "RFx copilot (draft + stub release)", "/api/copilot", "Claude", "In progress", "P1", D(21,18,30), "Built; not yet run live"),
 ("3. Build: engine & AI", "Polish: merge duplicate 'terms changed' exceptions", "src/lib/compute", "Claude", "Not started", "P2", D(22,12), "Seen in real run"),
 ("4. Build: screens", "Dashboard + inbox with Process all and live status", "src/app/page.tsx", "Claude", "Done", "P0", D(21,21), ""),
 ("4. Build: screens", "Comparison grid with colours and coverage lines", "src/app/compare", "Claude", "Done", "P0", D(21,22), ""),
 ("4. Build: screens", "Evidence drawer (pdf/image/xlsx/docx/eml, history, actions)", "src/components/cell-drawer.tsx, evidence.tsx", "Claude", "Done", "P0", D(21,23), ""),
 ("4. Build: screens", "Exceptions queue with draft-question button", "src/app/exceptions", "Claude", "Done", "P0", D(22,1), ""),
 ("4. Build: screens", "Award page (scenario controls, submit/approve, export)", "src/app/award", "Claude", "Done", "P0", D(22,2), ""),
 ("4. Build: screens", "Analyst chat with charts and tables", "src/app/analyst", "Claude", "Done", "P0", D(22,3), ""),
 ("4. Build: screens", "RFx copilot page", "src/app/copilot", "Claude", "In progress", "P1", D(22,4), ""),
 ("4. Build: screens", "Ledger page, role switcher, 'synthetic data' labels", "src/app/ledger", "Claude", "Done", "P1", D(22,5), ""),
 ("5. Quality & testing", "Unit tests (engine, store, parsers, award)", "tests/unit + tests/security (49 passing)", "Claude", "Done", "P0", D(21,17), ""),
 ("5. Quality & testing", "Extraction accuracy eval vs answer key", "scripts/eval.mts -> tests/extraction/RESULTS.md", "Claude", "Done", "P0", D(22,8), "174/174 lines, 164/164 prices, 144/144 final, 15/15 traps, 5/5 qualification; 10 ambiguous lines flagged"),
 ("5. Quality & testing", "Security tests (prompt injection, supplier isolation)", "tests/security (14 tests)", "Claude", "Done", "P0", D(22,9), "Roles, award gate, STALE, supplier isolation, passcode"),
 ("5. Quality & testing", "Analyst conversation tests (VP question, FX refusal)", "scripts/analyst-eval.mts -> tests/extraction/ANALYST.md", "Claude", "Done", "P0", D(22,10), "Real model, 4 conversations"),
 ("5. Quality & testing", "Playwright end-to-end run of the demo path", "tests/e2e/demo-path.spec.ts (8 steps)", "Claude", "Done", "P0", D(22,11), "Found and fixed the 32-item clarification bug"),
 ("5. Quality & testing", "Code review of the full diff and fixes", "docs/REVIEW_FINDINGS.md", "Claude", "Done", "P0", D(22,12), "7 fixed, 5 recorded as demo limits"),
 ("5. Quality & testing", "Lighthouse + accessibility pass", "report in docs/", "Claude", "Not started", "P2", D(22,13), ""),
 ("6. Deployment", "Create Neon Postgres database", "DATABASE_URL", "You", "Blocked", "P0", D(22,12), "Needs your Neon login; Claude guides"),
 ("6. Deployment", "Create Vercel project, set env vars, deploy", "Live URL", "You + Claude", "Blocked", "P0", D(22,13), "Needs your Vercel login and approval"),
 ("6. Deployment", "Pre-run extraction on live so graders see results instantly", "Live app", "Claude", "Not started", "P0", D(22,14), ""),
 ("6. Deployment", "Live smoke test (Playwright on the live URL, incognito)", "evidence screenshot", "Claude", "Not started", "P0", D(22,15), ""),
 ("7. Documentation", "Explainer: problem, personas, options, glossary (HTML)", "docs/explainer/index.html", "Claude", "Done", "P1", D(21,17,10), "Local only until you approve publishing"),
 ("7. Documentation", "README (what it is, how to run, architecture, limits)", "README.md", "Claude", "Not started", "P0", D(22,16), ""),
 ("7. Documentation", "One-page note: decisions and deliberate exclusions", "docs/submission/one-pager.pdf", "Claude", "Not started", "P0", D(22,16), "Required by the brief"),
 ("7. Documentation", "Design document for submission (HLD/LLD, trust model, eval)", "docs/submission/design.pdf", "Claude", "Not started", "P0", D(22,17), "From spec + results"),
 ("7. Documentation", "Notion workspace with all docs", "Notion", "You + Claude", "Blocked", "P1", D(22,18), "You: create workspace + connect Notion connector. Then Claude fills pages"),
 ("7. Documentation", "Update submission plan to 22 Dec 21:00 target", "docs/SUBMISSION_PLAN.md", "Claude", "Not started", "P2", D(21,18), ""),
 ("7. Documentation", "Plain-language pass on all reader-facing text", "humanizer", "Claude", "Not started", "P1", D(22,18), ""),
 ("8. Presentation (PPT)", "Deck outline (story, problem, solution, demo, results, next steps)", "docs/SUBMISSION_PLAN.md", "Claude", "Done", "P1", D(21,15), "Draft outline exists"),
 ("8. Presentation (PPT)", "Product screenshots for deck", "docs/submission/img", "Claude", "Not started", "P0", D(22,16), "After deploy"),
 ("8. Presentation (PPT)", "Build the deck (10-12 slides)", "docs/submission/deck.pptx", "Claude", "Not started", "P0", D(22,18), ""),
 ("8. Presentation (PPT)", "Review the deck and give feedback", "deck.pptx", "You", "Not started", "P0", D(22,19), ""),
 ("9. Video", "Walkthrough script (5-7 min) with timings", "docs/submission/video-script.md", "Claude", "In progress", "P0", D(22,17), "Draft in SUBMISSION_PLAN; update to final UI"),
 ("9. Video", "Analyst conversation script (questions to ask live)", "docs/submission/analyst-script.md", "Claude", "Not started", "P0", D(22,17), ""),
 ("9. Video", "Recording checklist (screen, mic, browser state, reset)", "docs/submission/recording-checklist.md", "Claude", "Not started", "P1", D(22,17), ""),
 ("9. Video", "Record full walkthrough (Loom or Drive)", "Loom link", "You", "Not started", "P0", D(22,20), "Only you can record"),
 ("9. Video", "Record analyst conversation", "Loom link", "You", "Not started", "P0", D(22,20), ""),
 ("9. Video", "Set sharing to 'anyone with the link'", "links", "You", "Not started", "P0", D(22,20,30), ""),
 ("10. Submission", "Public GitHub repo", "GitHub", "Claude", "Done", "P0", D(21,16,30), "Approved by you"),
 ("10. Submission", "Links page (live, hosting, video, deck, docs, repo)", "submission/LINKS.md", "Claude", "Not started", "P0", D(22,20,30), ""),
 ("10. Submission", "Test every link in an incognito window", "checklist", "You + Claude", "Not started", "P0", D(22,21), ""),
 ("10. Submission", "Submit via Aerchain's form", "form", "You", "Blocked", "P0", D(23,13), "Waiting for Aerchain to send the form link; hard deadline 23 Dec 13:00 IST"),
]

STAT = ["Done", "In progress", "Not started", "Blocked"]
PH = []
for t in T:
    if t[0] not in PH: PH.append(t[0])

hdr_font = Font(name=F, bold=True, color="FFFFFF")
hdr_fill = PatternFill("solid", fgColor="1F2937")
thin = Side(style="thin", color="D9DDE3")
border = Border(left=thin, right=thin, top=thin, bottom=thin)
base = Font(name=F, size=10)

wb = Workbook()
# ---------------- Tasks ----------------
ws = wb.active
ws.title = "Tasks"
cols = ["ID", "Phase", "Task", "Output / where it lives", "Owner", "Status", "Priority", "Due (IST)", "Done on", "Days late", "Notes"]
widths = [7, 22, 58, 40, 13, 13, 9, 17, 17, 10, 50]
ws.append(cols)
for i, w in enumerate(widths, 1):
    ws.column_dimensions[get_column_letter(i)].width = w
for c in ws[1]:
    c.font = hdr_font; c.fill = hdr_fill; c.alignment = Alignment(vertical="center", wrap_text=True); c.border = border
ws.row_dimensions[1].height = 22
now = D(21, 17, 40)
for n, t in enumerate(T, 1):
    r = n + 1
    ph, task, out, owner, st, pr, due, note = t
    ws.cell(r, 1, f"T{n:02d}")
    ws.cell(r, 2, ph); ws.cell(r, 3, task); ws.cell(r, 4, out); ws.cell(r, 5, owner)
    ws.cell(r, 6, st); ws.cell(r, 7, pr); ws.cell(r, 8, due)
    ws.cell(r, 9, now if st == "Done" else None)
    # Late = not done and due before today's date (recalculates when the file is opened)
    ws.cell(r, 10, f'=IF(F{r}="Done","",IF(H{r}<NOW(),ROUND(NOW()-H{r},1),""))')
    ws.cell(r, 11, note)
    for c in range(1, 12):
        cell = ws.cell(r, c); cell.font = base; cell.border = border
        cell.alignment = Alignment(vertical="top", wrap_text=c in (3, 4, 11))
    ws.cell(r, 8).number_format = "dd-mmm hh:mm"
    ws.cell(r, 9).number_format = "dd-mmm hh:mm"
    ws.cell(r, 10).number_format = "0.0;-0.0;"
last = len(T) + 1
ws.freeze_panes = "D2"
ws.auto_filter.ref = f"A1:K{last}"
dv = DataValidation(type="list", formula1='"' + ",".join(STAT) + '"', allow_blank=False)
ws.add_data_validation(dv); dv.add(f"F2:F{last+200}")
dvp = DataValidation(type="list", formula1='"P0,P1,P2"'); ws.add_data_validation(dvp); dvp.add(f"G2:G{last+200}")
dvo = DataValidation(type="list", formula1='"Claude,You,You + Claude"'); ws.add_data_validation(dvo); dvo.add(f"E2:E{last+200}")
fills = {"Done": "D9F2E3", "In progress": "FFF1C2", "Not started": "EEF0F4", "Blocked": "F9D6D2"}
for s, col in fills.items():
    ws.conditional_formatting.add(f"F2:F{last+200}", CellIsRule(operator="equal", formula=[f'"{s}"'], fill=PatternFill("solid", fgColor=col)))
ws.conditional_formatting.add(f"J2:J{last+200}", FormulaRule(formula=[f'AND(ISNUMBER(J2),J2>0)'], font=Font(name=F, color="C0392B", bold=True)))

# ---------------- Dashboard ----------------
db = wb.create_sheet("Dashboard", 0)
db["A1"] = "Aerchain take-home · project tracker"; db["A1"].font = Font(name=F, size=16, bold=True)
db["A2"] = "Target: everything ready by 22 Dec 2026 21:00 IST · Hard deadline 23 Dec 13:00 IST · Data in the app is synthetic"; db["A2"].font = Font(name=F, size=10, italic=True, color="5B6475")
db["A3"] = "Edit only the Tasks sheet (Status, Owner, Due, Notes). Everything here updates by formula."; db["A3"].font = Font(name=F, size=10, color="5B6475")
heads = ["Phase", "Total", "Done", "In progress", "Not started", "Blocked", "% done"]
for i, h in enumerate(heads, 1):
    c = db.cell(5, i, h); c.font = hdr_font; c.fill = hdr_fill; c.border = border
TR = f"Tasks!$B$2:$B${last+200}"; SR = f"Tasks!$F$2:$F${last+200}"
for k, p in enumerate(PH):
    r = 6 + k
    db.cell(r, 1, p)
    db.cell(r, 2, f'=COUNTIF({TR},A{r})')
    for j, s in enumerate(STAT):
        db.cell(r, 3 + j, f'=COUNTIFS({TR},$A{r},{SR},"{s}")')
    db.cell(r, 7, f'=IF(B{r}=0,0,C{r}/B{r})')
tot = 6 + len(PH)
db.cell(tot, 1, "All phases")
for j in range(2, 7):
    L = get_column_letter(j); db.cell(tot, j, f"=SUM({L}6:{L}{tot-1})")
db.cell(tot, 7, f'=IF(B{tot}=0,0,C{tot}/B{tot})')
for r in range(6, tot + 1):
    for c in range(1, 8):
        cell = db.cell(r, c); cell.font = Font(name=F, size=10, bold=(r == tot)); cell.border = border
    db.cell(r, 7).number_format = "0%"
db.conditional_formatting.add(f"G6:G{tot}", __import__("openpyxl").formatting.rule.DataBarRule(start_type="num", start_value=0, end_type="num", end_value=1, color="1F8A4C"))
r0 = tot + 2
db.cell(r0, 1, "Overdue (not done, past due)").font = Font(name=F, bold=True, size=10)
db.cell(r0, 2, f'=COUNTIF(Tasks!$J$2:$J${last+200},">0")')
db.cell(r0 + 1, 1, "Open P0 tasks").font = Font(name=F, bold=True, size=10)
db.cell(r0 + 1, 2, f'=COUNTIFS(Tasks!$G$2:$G${last+200},"P0",{SR},"<>Done")')
db.cell(r0 + 2, 1, "Waiting on you (owner = You, not done)").font = Font(name=F, bold=True, size=10)
db.cell(r0 + 2, 2, f'=COUNTIFS(Tasks!$E$2:$E${last+200},"You*",{SR},"<>Done")')
for r in range(r0, r0 + 3):
    db.cell(r, 2).font = Font(name=F, size=10, bold=True)
db.column_dimensions["A"].width = 38
for L in "BCDEFG": db.column_dimensions[L].width = 13

# ---------------- Deliverables ----------------
dl = wb.create_sheet("Deliverables")
dh = ["Deliverable", "Asked by", "Format", "Link (fill in)", "Status", "Tracker tasks"]
dl.append(dh)
rows = [
 ("Working prototype (live link)", "Email + brief", "URL", "", "Not started", "T44-T47"),
 ("Hosting link", "Email", "URL", "", "Not started", "T45"),
 ("Recorded walkthrough of the build", "Email + brief", "Loom / Google Drive", "", "Not started", "T59, T62, T64"),
 ("Recorded analyst conversation", "Brief", "Loom / Google Drive", "", "Not started", "T60, T63"),
 ("Document / PPT on what was built", "Email", "PPTX + PDF", "", "Not started", "T51, T56-T58"),
 ("One-page note: decisions and exclusions", "Brief", "PDF", "", "Not started", "T50"),
 ("Public code repository", "Our choice", "GitHub", "", "Done", "T65"),
 ("Submission form", "Email (link to come)", "Form", "", "Blocked", "T68"),
]
for x in rows: dl.append(list(x))
for c in dl[1]:
    c.font = hdr_font; c.fill = hdr_fill; c.border = border
for row in dl.iter_rows(min_row=2, max_row=len(rows) + 1):
    for c in row:
        c.font = base; c.border = border; c.alignment = Alignment(vertical="top", wrap_text=True)
    row[3].fill = PatternFill("solid", fgColor="FFFF00")
for i, w in enumerate([40, 20, 20, 45, 13, 18], 1):
    dl.column_dimensions[get_column_letter(i)].width = w
dv2 = DataValidation(type="list", formula1='"' + ",".join(STAT) + '"'); dl.add_data_validation(dv2); dv2.add("E2:E50")
for s, col in fills.items():
    dl.conditional_formatting.add("E2:E50", CellIsRule(operator="equal", formula=[f'"{s}"'], fill=PatternFill("solid", fgColor=col)))
dl.cell(len(rows) + 3, 1, "Yellow cells: paste the final link. Test each one in an incognito window before submitting.").font = Font(name=F, size=9, italic=True)

# ---------------- Legend ----------------
lg = wb.create_sheet("Legend")
lines = [
 ("How to use", ""),
 ("Status", "Done · In progress · Not started · Blocked (pick from the dropdown)"),
 ("Priority", "P0 = needed to submit · P1 = makes it strong · P2 = nice to have"),
 ("Owner", "Claude = I do it · You = only you can (logins, recording, final review) · You + Claude = together"),
 ("Days late", "Calculated: days past due for tasks not Done. Blank when on time."),
 ("Done on", "Date a task was marked done. Tasks done before this file existed show 21-Dec 17:10."),
 ("Example row", "T19 · 3. Build · AI extraction with evidence · src/lib/extract · Claude · Done · P0 · 21-Dec 17:00"),
 ("Blocked items", "Neon + Vercel need your logins; Notion needs the connector signed in and a workspace you create; the form link comes from Aerchain."),
]
for a, b in lines: lg.append([a, b])
lg["A1"].font = Font(name=F, bold=True, size=12)
for r in range(2, len(lines) + 1):
    lg.cell(r, 1).font = Font(name=F, bold=True, size=10); lg.cell(r, 2).font = base
    lg.cell(r, 2).alignment = Alignment(wrap_text=True)
lg.column_dimensions["A"].width = 16; lg.column_dimensions["B"].width = 100

wb.save(OUT)
print("saved", OUT, len(T), "tasks")
