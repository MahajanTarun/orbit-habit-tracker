# Orbit Windows System Tray Widget (PowerShell, zero dependencies)
# Usage: Set $env:ORBIT_GH_TOKEN = "ghp_..." or place ORBIT_GH_TOKEN=ghp_... in %USERPROFILE%\.orbit_env
# Run: powershell -WindowStyle Hidden -ExecutionPolicy Bypass -File orbit_tray.ps1

Add-Type -AssemblyName System.Windows.Forms
Add-Type -AssemblyName System.Drawing

$envFile = Join-Path $env:USERPROFILE ".orbit_env"
if (Test-Path $envFile) {
    Get-Content $envFile | ForEach-Object {
        if ($_ -match "^\s*([^#=]+?)\s*=\s*(.+?)\s*$") {
            [Environment]::SetEnvironmentVariable($matches[1], $matches[2].Trim('"').Trim("'"))
        }
    }
}

$token = $env:ORBIT_GH_TOKEN
$gistId = $env:ORBIT_GIST_ID
$appUrl = if ($env:ORBIT_URL) { $env:ORBIT_URL } else { "https://mahajantarun.github.io/orbit-habit-tracker/?widget=1" }

$notifyIcon = New-Object System.Windows.Forms.NotifyIcon
$notifyIcon.Icon = [System.Drawing.SystemIcons]::Application
$notifyIcon.Visible = $true
$notifyIcon.Text = "Orbit Tracker"

$menu = New-Object System.Windows.Forms.ContextMenuStrip
$openItem = $menu.Items.Add("Open Orbit Widget")
$openItem.Add_Click({ Start-Process $appUrl })
$exitItem = $menu.Items.Add("Exit")
$exitItem.Add_Click({ $notifyIcon.Visible = $false; [System.Windows.Forms.Application]::Exit() })
$notifyIcon.ContextMenuStrip = $menu
$notifyIcon.Add_DoubleClick({ Start-Process $appUrl })

function Update-OrbitStatus {
    if (-not $token) {
        $notifyIcon.Text = "Orbit: Set ORBIT_GH_TOKEN in ~/.orbit_env"
        return
    }
    try {
        $headers = @{ Authorization = "Bearer $token"; Accept = "application/vnd.github+json" }
        if (-not $script:gistId) {
            $gists = Invoke-RestMethod -Uri "https://api.github.com/gists?per_page=50" -Headers $headers
            $match = $gists | Where-Object { -not $_.public -and $_.files."orbit-tracker-data.json" } | Select-Object -First 1
            if ($match) { $script:gistId = $match.id } else { return }
        }
        $gist = Invoke-RestMethod -Uri "https://api.github.com/gists/$($script:gistId)" -Headers $headers
        $data = $gist.files."orbit-tracker-data.json".content | ConvertFrom-Json
        $now = Get-Date
        $today = $now.ToString("yyyy-MM-dd")
        $nowMin = $now.Hour * 60 + $now.Minute

        $items = @()
        foreach ($h in $data.dailyHabits) {
            if ($h.time -match "^(\d+):(\d+)$") {
                $dur = if ($h.durationMin) { [int]$h.durationMin } else { 30 }
                $items += [PSCustomObject]@{ Kind="Habit"; Title=$h.title; Start=([int]$matches[1]*60 + [int]$matches[2]); Dur=$dur }
            }
        }
        foreach ($t in $data.dailyTasks) {
            if ($t.date -eq $today -and $t.time -match "^(\d+):(\d+)$") {
                $dur = if ($t.durationMin) { [int]$t.durationMin } else { 30 }
                $items += [PSCustomObject]@{ Kind="Task"; Title=$t.title; Start=([int]$matches[1]*60 + [int]$matches[2]); Dur=$dur }
            }
        }
        $items = $items | Sort-Object Start
        $cur = $items | Where-Object { $nowMin -ge $_.Start -and $nowMin -lt ($_.Start + $_.Dur) } | Select-Object -First 1
        $nxt = $items | Where-Object { $_.Start -gt $nowMin } | Select-Object -First 1

        $curTxt = if ($cur) { "Now: $($cur.Title)" } else { "Now: Free" }
        $nxtTxt = if ($nxt) { "Next: $($nxt.Title)" } else { "Next: None" }
        $label = "$curTxt | $nxtTxt"
        if ($label.Length -gt 63) { $label = $label.Substring(0, 60) + "..." }
        $notifyIcon.Text = $label
    } catch {
        $notifyIcon.Text = "Orbit: Offline"
    }
}

$timer = New-Object System.Windows.Forms.Timer
$timer.Interval = 60000
$timer.Add_Tick({ Update-OrbitStatus })
$timer.Start()
Update-OrbitStatus

[System.Windows.Forms.Application]::Run()
