# Copies this folder's Claude Code setup into your user folder, or saves your current one back here.
#   .\sync.ps1 install   copy CLAUDE.md, rules and agents into ~\.claude (existing files are backed up as .bak)
#   .\sync.ps1 save      copy ~\.claude\CLAUDE.md, rules and agents back into this folder to commit
# It never touches settings.json, credentials, sessions or plugin data. This repo is public: read the diff before you commit a save.
param([Parameter(Mandatory = $true)][ValidateSet('install', 'save')][string]$Mode)

$ErrorActionPreference = 'Stop'
$here = $PSScriptRoot
$home_ = if ($env:CLAUDE_CONFIG_DIR) { $env:CLAUDE_CONFIG_DIR } else { Join-Path $env:USERPROFILE '.claude' }
$items = @('CLAUDE.md', 'rules', 'agents')

foreach ($item in $items) {
  $from = if ($Mode -eq 'install') { Join-Path $here $item } else { Join-Path $home_ $item }
  $to = if ($Mode -eq 'install') { Join-Path $home_ $item } else { Join-Path $here $item }

  if (-not (Test-Path $from)) { Write-Host "skip $item (not found)"; continue }

  if ((Get-Item $from).PSIsContainer) {
    New-Item -ItemType Directory -Force -Path $to | Out-Null
    foreach ($f in Get-ChildItem $from -Filter '*.md' -File) {
      $dest = Join-Path $to $f.Name
      if ($Mode -eq 'install' -and (Test-Path $dest)) { Copy-Item $dest "$dest.bak" -Force }
      Copy-Item $f.FullName $dest -Force
      Write-Host "$Mode $item\$($f.Name)"
    }
  } else {
    New-Item -ItemType Directory -Force -Path (Split-Path $to) | Out-Null
    if ($Mode -eq 'install' -and (Test-Path $to)) { Copy-Item $to "$to.bak" -Force }
    Copy-Item $from $to -Force
    Write-Host "$Mode $item"
  }
}

if ($Mode -eq 'save') { Write-Host 'Saved. Check git diff for anything private before you commit.' }
