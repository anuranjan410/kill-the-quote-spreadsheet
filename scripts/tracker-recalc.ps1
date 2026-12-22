# Recalculates docs/PROJECT_TRACKER.xlsx in Excel so cached Dashboard values are current, and reports formula errors.
$p = Join-Path (Split-Path $PSScriptRoot -Parent) "docs\PROJECT_TRACKER.xlsx"
$xl = New-Object -ComObject Excel.Application
$xl.Visible = $false; $xl.DisplayAlerts = $false
try {
  $wb = $xl.Workbooks.Open($p)
  $xl.CalculateFull()
  $errs = 0; $n = 0
  foreach ($s in $wb.Worksheets) { foreach ($c in $s.UsedRange.Cells) { if ($c.HasFormula) { $n++; if ($c.Text -like "#*") { $errs++ } } } }
  $d = $wb.Worksheets.Item("Dashboard")
  $all = $d.Cells.Item(16,1).Text + ": " + $d.Cells.Item(16,3).Text + " of " + $d.Cells.Item(16,2).Text + " done (" + $d.Cells.Item(16,7).Text + ")"
  $wb.Save(); $wb.Close($true)
  "formulas=$n errors=$errs | $all | saved $(Get-Date -Format 'dd-MMM HH:mm')"
} finally { $xl.Quit(); [void][Runtime.InteropServices.Marshal]::ReleaseComObject($xl) }
