"""Update docs/PROJECT_TRACKER.xlsx (Tasks sheet) without touching formulas.

  python scripts/tracker.py set T49 Done "note text"          # status (+ optional note); Done stamps "Done on" now
  python scripts/tracker.py set T49 "In progress"
  python scripts/tracker.py add "4. Build: screens" "Task title" "Output / where" P1 "Due 2026-12-22 18:00" ["note"]
  python scripts/tracker.py show                              # everything not done

Run scripts/tracker-recalc.ps1 afterwards so the Dashboard numbers refresh (Excel recalculation).
"""
import copy, datetime as dt, shutil, sys, pathlib
import openpyxl

P = pathlib.Path(__file__).resolve().parent.parent / "docs" / "PROJECT_TRACKER.xlsx"
STATUSES = {"Done", "In progress", "Not started", "Blocked"}


def load():
    wb = openpyxl.load_workbook(P)
    return wb, wb["Tasks"]


def find(ws, tid):
    for r in ws.iter_rows(min_row=2):
        if r[0].value == tid:
            return r
    sys.exit(f"No task {tid}")


def main(a):
    if not a:
        sys.exit(__doc__)
    cmd = a[0]
    if cmd == "show":
        _, ws = load()
        for r in ws.iter_rows(min_row=2, values_only=True):
            if r[5] != "Done":
                print(r[0], "|", r[2][:70], "|", r[5], "|", r[6], "|", r[7].strftime("%d %H:%M") if r[7] else "")
        return
    wb, ws = load()
    if cmd == "set":
        row = find(ws, a[1])
        if a[2] not in STATUSES:
            sys.exit(f"Status must be one of {sorted(STATUSES)}")
        row[5].value = a[2]
        row[8].value = dt.datetime.now().replace(second=0, microsecond=0) if a[2] == "Done" else None
        if len(a) > 3:
            row[10].value = a[3]
    elif cmd == "add":
        phase, title, out, pri, due = a[1:6]
        note = a[6] if len(a) > 6 else None
        last = ws.max_row
        n = max(int(r[0].value[1:]) for r in ws.iter_rows(min_row=2) if r[0].value) + 1
        r = last + 1
        for c in range(1, 12):
            ws.cell(row=r, column=c)._style = copy.copy(ws.cell(row=last, column=c)._style)
        vals = [f"T{n}", phase, title, out, "Claude", "Not started", pri, dt.datetime.strptime(due.replace("Due ", ""), "%Y-%m-%d %H:%M"), None, f'=IF(F{r}="Done","",IF(H{r}<NOW(),ROUND(NOW()-H{r},1),""))', note]
        for c, v in enumerate(vals, 1):
            ws.cell(row=r, column=c).value = v
        print("added", vals[0])
    else:
        sys.exit(__doc__)
    wb.save(P)


main(sys.argv[1:])
