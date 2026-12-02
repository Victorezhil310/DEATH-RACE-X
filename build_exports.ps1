# Automated Exporter for DEATH RACE X (Windows EXE, Android Test APK, Android Release AAB)
$ErrorActionPreference = "Stop"
$env:Path = [System.Environment]::GetEnvironmentVariable("Path","Machine") + ";" + [System.Environment]::GetEnvironmentVariable("Path","User")

$tplDir = Join-Path $env:APPDATA "Godot\export_templates\4.7.2.stable"
if (-not (Test-Path $tplDir)) {
    Write-Host "Downloading Godot 4.7.2 export templates (~1.28 GB)..."
    $tpz = Join-Path $env:TEMP "Godot_v4.7.2-stable_export_templates.tpz"
    curl.exe -L "https://github.com/godotengine/godot/releases/download/4.7.2-stable/Godot_v4.7.2-stable_export_templates.tpz" -o $tpz
    New-Item -ItemType Directory -Force -Path $tplDir | Out-Null
    $zip = "$tpz.zip"
    Move-Item -Force $tpz $zip
    Expand-Archive -Path $zip -DestinationPath (Join-Path $env:TEMP "godot_tpl_extract") -Force
    Copy-Item -Recurse -Force (Join-Path $env:TEMP "godot_tpl_extract\templates\*") $tplDir
}

New-Item -ItemType Directory -Force -Path "d:\DEATH RACE X\build\windows", "d:\DEATH RACE X\build\android" | Out-Null

Write-Host "Exporting Windows Desktop EXE..."
godot_console --headless --path "d:\DEATH RACE X" --export-release "Windows Desktop" "d:\DEATH RACE X\build\windows\DEATH_RACE_X.exe"

Write-Host "Exporting Android Test APK..."
godot_console --headless --path "d:\DEATH RACE X" --export-debug "Android Test APK" "d:\DEATH RACE X\build\android\DEATH_RACE_X_test.apk"

Write-Host "Exporting Android Release AAB..."
godot_console --headless --path "d:\DEATH RACE X" --export-release "Android Release AAB" "d:\DEATH RACE X\build\android\DEATH_RACE_X_release.aab"

Write-Host "Done! Outputs are in d:\DEATH RACE X\build\"
