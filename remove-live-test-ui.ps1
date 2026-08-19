$ErrorActionPreference = "Stop"

$paths = @(
  "src/app/admin/testing/page.tsx",
  "src/app/admin/testing/live-test-console.tsx",
  "src/app/api/admin/test-runner/route.ts"
)

foreach ($path in $paths) {
  if (Test-Path $path) {
    Remove-Item -Force $path
  }
}

foreach ($dir in @("src/app/admin/testing", "src/app/api/admin/test-runner")) {
  if (Test-Path $dir) {
    $remaining = Get-ChildItem -Force $dir -ErrorAction SilentlyContinue
    if (-not $remaining) { Remove-Item -Force $dir }
  }
}

Write-Host "Admin live-test UI and API files removed."
