# Starts the API (7000), web app (7001) and demo store (7002), each in its own window.
# Run from the repo root:  powershell -ExecutionPolicy Bypass -File scripts/dev.ps1
$root = Split-Path -Parent $PSScriptRoot
$py = Join-Path $root "apps/api/.venv/Scripts/python.exe"
if (-not (Test-Path $py)) { Write-Error "Backend not set up yet. Follow 'Setup' in README.md first."; exit 1 }
if (-not (Test-Path (Join-Path $root "apps/web/node_modules"))) { Write-Error "Run 'npm install' in apps/web first."; exit 1 }

Start-Process powershell -ArgumentList "-NoExit","-Command","cd '$root/apps/api'; & '$py' -m app.main"
Start-Process powershell -ArgumentList "-NoExit","-Command","cd '$root/apps/web'; npm run dev"
Start-Process powershell -ArgumentList "-NoExit","-Command","cd '$root/apps/mock-store'; & '$py' -m http.server 7002 --bind 127.0.0.1"

Write-Host "Starting... open http://127.0.0.1:7001 in a minute (the API trains its model on first start)."
