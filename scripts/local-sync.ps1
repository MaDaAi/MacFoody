# Backup menu sync from a computer on the McMaster campus network (GitHub Actions is primary).
#
# Since December 2026 the MacNutrition menu report only answers inside McMaster's network, so the
# GitHub Actions sync times out. This script does the same job as .github/workflows/sync-menus.yml:
# fetch today's menu and hours, then commit and push the data if it changed.
#
# It runs in its own dedicated clone (never your working copy) and resets that clone to origin/main
# before every run, so it can't pick up unrelated local changes. Off campus, it stops after a quick
# reachability check. Remove the "MacFoody menu sync" scheduled task once GitHub can reach the site again.
#
# Usage: powershell -NoProfile -ExecutionPolicy Bypass -File scripts\local-sync.ps1

$ErrorActionPreference = "Stop"
$repo = Split-Path -Parent $PSScriptRoot
$log = Join-Path $repo "local-sync.log"
$source = "https://macnutrition.mcmaster.ca/Nutrition/ServiceMenuReport/Today"

function Write-Log([string]$message) {
  $line = "{0:yyyy-MM-dd HH:mm:ss}  {1}" -f (Get-Date), $message
  Add-Content -Path $log -Value $line -Encoding utf8
  Write-Output $line
}

function Invoke-Git {
  # Windows PowerShell turns any stderr line (even a warning) into an error under "Stop"; rely on the exit code instead.
  $ErrorActionPreference = "Continue"
  & git -C $repo @args 2>&1 | Out-String
  if ($LASTEXITCODE -ne 0) { throw "git $($args -join ' ') failed" }
}

# Keep the log short.
if ((Test-Path $log) -and (Get-Item $log).Length -gt 200KB) {
  Get-Content $log -Tail 300 | Set-Content $log -Encoding utf8
}

try {
  # 1. Can we reach the menu site? (Only works on McMaster's network right now.)
  try {
    $null = Invoke-WebRequest -Uri $source -Method Head -TimeoutSec 15 -UseBasicParsing
  } catch {
    Write-Log "Skipped: menu site not reachable from this network."
    exit 0
  }

  # 2. Start from exactly what's on GitHub.
  $null = Invoke-Git fetch --quiet origin main
  $null = Invoke-Git reset --quiet --hard origin/main

  # 2b. Backup only. GitHub's sync runs every 3 hours; this PC steps in only when today's menu is
  # missing or the data on GitHub is more than 3.5 hours old (GitHub couldn't reach the site).
  $torontoNow = [System.TimeZoneInfo]::ConvertTimeBySystemTimeZoneId([DateTime]::UtcNow, "Eastern Standard Time")
  $todayFile = Join-Path $repo ("data\menus\{0:yyyy-MM-dd}.json" -f $torontoNow)
  $lastDataCommit = [int64]((Invoke-Git log -1 --format=%ct origin/main -- data).Trim())
  $ageHours = ([DateTimeOffset]::UtcNow.ToUnixTimeSeconds() - $lastDataCommit) / 3600
  if ((Test-Path $todayFile) -and $ageHours -lt 3.5) {
    exit 0
  }

  # 3. Run the same ingestion the GitHub workflow runs.
  Push-Location (Join-Path $repo "ingestion")
  try {
    $ErrorActionPreference = "Continue"
    $output = & python -m macfoody_ingest --data-dir ../data 2>&1 | Out-String
    $code = $LASTEXITCODE
  } finally {
    $ErrorActionPreference = "Stop"
    Pop-Location
  }
  $summary = ($output -split "`n" | Where-Object { $_ -match '^\{"status"' } | Select-Object -Last 1)
  if ($code -ne 0) {
    Write-Log "Sync failed (exit $code). $summary"
    $null = Invoke-Git reset --quiet --hard origin/main
    exit 1
  }

  # 4. Commit and push only if the data changed, with the same author and message as the GitHub bot.
  # Only real status lines ("XY path"), not line-ending warnings git prints alongside them.
  $changes = (Invoke-Git status --porcelain -- data) -split "`r?`n" | Where-Object { $_ -match '^[ MADRCU?!]{2} \S' }
  if (-not $changes) {
    Write-Log "No data changes. $summary"
    exit 0
  }
  $today = [System.TimeZoneInfo]::ConvertTimeBySystemTimeZoneId([DateTime]::UtcNow, "Eastern Standard Time").ToString("yyyy-MM-dd")
  $null = Invoke-Git add data
  $null = Invoke-Git -c user.name="Mansoor Alakoozai" -c user.email="128437345+MaDaAi@users.noreply.github.com" commit --quiet -m "chore(data): sync menus $today"
  try {
    $null = Invoke-Git push --quiet origin HEAD:main
  } catch {
    # Someone pushed in between: rebase once and retry; if that fails, drop it and let the next run redo it.
    try {
      $null = Invoke-Git pull --quiet --rebase origin main
      $null = Invoke-Git push --quiet origin HEAD:main
    } catch {
      try { $null = Invoke-Git rebase --abort } catch { }
      $null = Invoke-Git reset --quiet --hard origin/main
      Write-Log "Push failed; will retry next run."
      exit 1
    }
  }
  Write-Log "Pushed menus for $today. $summary"
} catch {
  Write-Log "Error: $($_.Exception.Message)"
  exit 1
}
