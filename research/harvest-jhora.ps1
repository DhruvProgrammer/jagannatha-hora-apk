# Harvests JHora's "Copy complete calculations" output for every .jhd in a dir.
# Drives the running window via WM_COMMAND (research/jhora-menu.ps1), reads the
# clipboard and saves one UTF-8 dump per chart.
param(
  [string]$DataDir = "C:\Program Files (x86)\Jagannatha Hora\data",
  [string]$OutDir = (Join-Path $PSScriptRoot "oracle")
)
$ErrorActionPreference = "Stop"
$exe = "C:\Program Files (x86)\Jagannatha Hora\bin\jhora.exe"
New-Item -ItemType Directory -Force $OutDir | Out-Null
Get-Process jhora -ErrorAction SilentlyContinue | Stop-Process -Force

foreach ($jhd in Get-ChildItem $DataDir -Filter *.jhd) {
  $name = [System.IO.Path]::GetFileNameWithoutExtension($jhd.Name)
  $dest = Join-Path $OutDir "$name.txt"
  if ((Test-Path $dest) -and (Get-Item $dest).Length -gt 5000) { Write-Host "skip $name"; continue }
  Start-Process -FilePath $exe -ArgumentList "`"$($jhd.FullName)`"" | Out-Null
  Start-Sleep -Seconds 6
  Set-Clipboard -Value "probe-$name"
  & powershell -ExecutionPolicy Bypass -File (Join-Path $PSScriptRoot "jhora-menu.ps1") -Menu "Edit" -Item "complete calculations" | Out-Null
  Start-Sleep -Seconds 3
  $txt = Get-Clipboard -Raw
  if ($txt -and $txt.Length -gt 5000 -and $txt -notlike "probe-*") {
    Set-Content -Path $dest -Value $txt -Encoding UTF8
    Write-Host ("{0}: {1} chars" -f $name, $txt.Length)
  } else {
    Write-Host ("{0}: FAILED (len {1})" -f $name, ($txt | ForEach-Object { $_.Length }))
  }
  Get-Process jhora -ErrorAction SilentlyContinue | Stop-Process -Force
  Start-Sleep -Seconds 1
}
