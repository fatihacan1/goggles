# Live view of what goggles is doing: training progress and the web harvesters.
$host.UI.RawUI.WindowTitle = 'goggles - live'
function Bar($f, $w) { $n = [int]([math]::Min(1.0, [math]::Max(0.0, [double]$f)) * $w * 1.0); $n = [math]::Min($w, [math]::Round([math]::Min(1.0, [math]::Max(0.0, [double]$f)) * $w)); return ('#' * $n) + ('-' * ($w - $n)) }
Add-Type -Namespace G -Name P -MemberDefinition '[DllImport("ntdll.dll")] public static extern int NtSuspendProcess(System.IntPtr h); [DllImport("ntdll.dll")] public static extern int NtResumeProcess(System.IntPtr h);'
# training is paused by freezing its python processes (the GPU stops working at once; its memory stays held until it goes on)
function Get-Trainers { Get-CimInstance Win32_Process -Filter "Name='python.exe'" | Where-Object { $_.CommandLine -like '*train.py*' -or $_.CommandLine -like '*multiprocessing*' } }
function Set-Paused([bool]$p) { foreach ($t in Get-Trainers) { try { $h = (Get-Process -Id $t.ProcessId).Handle; if ($p) { [void][G.P]::NtSuspendProcess($h) } else { [void][G.P]::NtResumeProcess($h) } } catch {} } }
$global:paused = $false
while ($true) {
  $o = New-Object System.Collections.Generic.List[object]
  function Add($t, $c = 'Gray') { $o.Add(@($t, $c)) }
  Add('GOGGLES  (screen element detector)' ) 'DarkYellow'; Add('')
  $st = Get-ChildItem runs -Filter 'r*-stages.txt' | Sort-Object LastWriteTime | Select-Object -Last 1
  if ($st) {
    $now = Get-Content $st.FullName -Tail 1
    Add("NOW ($($st.BaseName -replace '-stages', '')):  $now") 'Green'
    if ($now -match 'waiting|converting') {
      $c = Get-ChildItem data -Filter 'gc*.log' | Sort-Object LastWriteTime | Select-Object -Last 1
      $tot0 = (Get-ChildItem data/groundcua -Filter *.png -Recurse).Count
      $m0 = [regex]::Match((Get-Content $c.FullName -Tail 1), '(\d+) screens')
      if ($m0.Success -and $tot0) { $n0 = [int]$m0.Groups[1].Value; Add("  preparing real screens: $n0 of $tot0   [$(Bar ($n0 / $tot0) 30)]   training starts by itself after this") 'Cyan' }
    }
    Add('')
  }
  $shots = (Get-ChildItem data -Filter boxes.jsonl -Recurse | ForEach-Object { (Get-Content $_.FullName).Count } | Measure-Object -Sum).Sum
  Add("Training pictures collected: $shots")
  foreach ($l in Get-ChildItem data -Filter 'web*.log') { Add("  $($l.BaseName): $(Get-Content $l.FullName -Tail 1)") }
  Add('')
  $run = Get-ChildItem runs -Filter *.log | Sort-Object LastWriteTime | Select-Object -Last 1
  if ($run) {
    $t = Get-Content $run.FullName -Raw -Encoding utf8
    Add("TRAINING  $($run.BaseName)") 'DarkYellow'
    $eps = [regex]::Matches($t, '\[(\d\d\d\d-\d\d-\d\d \d\d:\d\d:\d\d)\] \[INFO\] rf-detr - Best EMA metric improved to [\d.]+ \(epoch (\d+)\)')
    $m = [regex]::Matches($t, 'Epoch \d+/(\d+)'); $tot = if ($m.Count) { $m[$m.Count - 1].Groups[1].Value } else { $null }
    $m = [regex]::Matches($t, 'Val \(ema\) \(Epoch (\d+)/'); $done = if ($m.Count) { $m[$m.Count - 1].Groups[1].Value } else { $null }
    # time left: from the rounds already done, or before the first one ends from the dataset size
    # (the last runs took about 0.14 s per training picture per round on this GPU)
    $start = [regex]::Match($t, '^\[(\d\d\d\d-\d\d-\d\d \d\d:\d\d:\d\d)\]')
    $epochs = [regex]::Match($t, 'train\.py \S+ \S+ (\d+)')
    if (-not $done -and $start.Success) {
      $dsLog = Get-ChildItem data -Filter 'ds*.log' | Sort-Object LastWriteTime | Select-Object -Last 1
      $nTrain = if ($dsLog) { [regex]::Match((Get-Content $dsLog.FullName -Raw), 'train (\d+) images').Groups[1].Value } else { '' }
      if ($nTrain) {
        $per = 0.14 * [int]$nTrain; $since = ((Get-Date) - [datetime]$start.Groups[1].Value).TotalSeconds
        $n = if ($tot) { [int]$tot } else { 8 }
        Add("  round 1 of $n running   [$(Bar ($since / $per) 30)]")
        Add("  time left: ~$([int]([math]::Max(0, $n * $per - $since) / 60)) min  (estimate until round 1 ends)") 'Cyan'
      }
    }
    if ($done -and $tot) {
      Add("  rounds done: $done of $tot   [$(Bar ($done / $tot) 30)]")
      if ($eps.Count -ge 2) {
        $times = $eps | ForEach-Object { [datetime]$_.Groups[1].Value }
        $per = ($times[-1] - $times[0]).TotalSeconds / ($eps.Count - 1)
        $since = ((Get-Date) - $times[-1]).TotalSeconds
        Add("  this round:      [$(Bar ($since / $per) 30)]  $([int]$since)s of ~$([int]$per)s")
        $left = ($tot - $done) * $per - $since
        Add("  time left: ~$([int]([math]::Max(0,$left) / 60)) min")
      }
    }
    $rows = [regex]::Matches($t, '│ (0\.\d+) │ (0\.\d+) │ (0\.\d+) │ (0\.\d+) │ (0\.\d+) │ (0\.\d+) │ (0\.\d+) │')
    if (-not $rows.Count) {
      $prev = Get-ChildItem runs -Filter *.log | Sort-Object LastWriteTime | Select-Object -Last 2 | Select-Object -First 1
      $pt = Get-Content $prev.FullName -Raw -Encoding utf8
      $prows = [regex]::Matches($pt, '│ (0\.\d+) │ (0\.\d+) │ (0\.\d+) │ (0\.\d+) │ (0\.\d+) │ (0\.\d+) │ (0\.\d+) │')
      Add('')
      if ($prows.Count) { $pv = [double]$prows[$prows.Count - 1].Groups[5].Value; Add("  MAIN ACCURACY:  first check comes at the end of round 1   (previous model $($prev.BaseName): $('{0:N1}' -f ($pv*100))%)") 'Yellow' }
    }
    if ($rows.Count) {
      $r = $rows[$rows.Count - 1].Groups
      $pc = { param($v) '{0,5:N1}%' -f ([double]$v * 100) }
      $f1 = [double]$r[5].Value
      $col = if ($f1 -ge 0.7) { 'Green' } elseif ($f1 -ge 0.4) { 'Yellow' } else { 'Red' }
      Add('')
      Add("  MAIN ACCURACY:  $(& $pc $r[5].Value)   [$(Bar $f1 40)]") $col
      Add('  (F1: finding the real buttons and being right about them, together)') 'DarkGray'
      Add('  details (checked on pictures it has not trained on)') 'DarkYellow'
      Add("  finds the real buttons (recall):     $(& $pc $r[7].Value)  [$(Bar ([double]$r[7].Value) 30)]") 'Cyan'
      Add("  its finds are right (precision):     $(& $pc $r[6].Value)  [$(Bar ([double]$r[6].Value) 30)]") 'Cyan'
      Add("  boxes in the right place (mAP50):    $(& $pc $r[2].Value)  [$(Bar ([double]$r[2].Value) 30)]") 'Cyan'
      Add("  strict score (mAP50:95):             $(& $pc $r[1].Value)")
      if ($rows.Count -ge 2) { $p = $rows[$rows.Count - 2].Groups; $d = ([double]$r[2].Value - [double]$p[2].Value) * 100; Add("  change since last round (mAP50):     $('{0:+0.0;-0.0}' -f $d) points") }
    }
    if (Test-Path runs/desktop-eval.txt) { Add(''); Add("  REAL DESKTOP TEST (Notepad, Calculator, PeachCord...):  $(Get-Content runs/desktop-eval.txt -Raw)".Trim()) 'Magenta' }
    $gpu = (nvidia-smi --query-gpu=utilization.gpu,memory.used --format=csv,noheader 2>$null)
    $age = [int]((Get-Date) - (Get-Item $run.FullName).LastWriteTime).TotalSeconds
    Add(''); Add("  GPU busy: $gpu   (log written ${age}s ago; quiet during a round is normal)")
  }
  Clear-Host
  if ($global:paused) { Write-Host '  PAUSED - the GPU is free for games (its memory stays held). Press R to go on.' -ForegroundColor Black -BackgroundColor Yellow; Write-Host '' }
  $o | ForEach-Object { Write-Host $_[0] -ForegroundColor $_[1] }
  Write-Host ''
  Write-Host '  P = pause training   R = go on' -ForegroundColor DarkGray
  for ($i = 0; $i -lt 30; $i++) {
    if ([Console]::KeyAvailable) {
      $k = [Console]::ReadKey($true).Key
      if ($k -eq 'P' -and -not $global:paused) { Set-Paused $true; $global:paused = $true; break }
      if ($k -eq 'R' -and $global:paused) { Set-Paused $false; $global:paused = $false; break }
    }
    Start-Sleep -Milliseconds 100
  }
}
