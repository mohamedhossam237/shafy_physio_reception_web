# Builds a signed release APK and copies it to mobile/artifacts.
# Usage: powershell -ExecutionPolicy Bypass -File mobile\scripts\build-apk.ps1 [-Clean] [-OutputApk <path>]
# -OutputApk: write somewhere other than mobile/artifacts. Use it for test/preview builds,
# so the shareable APK in artifacts is never replaced by one.
param([switch]$Clean, [string]$OutputApk)

$ErrorActionPreference = 'Stop'
$mobile = Split-Path -Parent $PSScriptRoot
$android = Join-Path $mobile 'android'

# Let Gradle find the Android SDK even when ANDROID_HOME is not set.
if (-not $env:ANDROID_HOME) { $env:ANDROID_HOME = Join-Path $env:LOCALAPPDATA 'Android\Sdk' }
if (-not (Test-Path $env:ANDROID_HOME)) { throw "Android SDK not found at $env:ANDROID_HOME" }
$env:ANDROID_SDK_ROOT = $env:ANDROID_HOME
$localProps = Join-Path $android 'local.properties'
if (-not (Test-Path $localProps)) {
    Set-Content -Encoding ascii $localProps ("sdk.dir=" + ($env:ANDROID_HOME -replace '\\', '\\'))
}

$tasks = @('assembleRelease', '--no-daemon')
if ($Clean) { $tasks = @('clean') + $tasks }
Push-Location $android
try {
    & (Join-Path $android 'gradlew.bat') @tasks
    if ($LASTEXITCODE -ne 0) { throw "Gradle build failed ($LASTEXITCODE)" }
} finally { Pop-Location }

$built = Join-Path $android 'app\build\outputs\apk\release\app-release.apk'
if (-not (Test-Path $built)) { throw "Signed APK not produced: $built (is mobile/.android-signing present?)" }

$version = (Get-Content (Join-Path $mobile 'app.json') -Raw | ConvertFrom-Json).expo.version
$out = if ($OutputApk) { $OutputApk } else { Join-Path $mobile "artifacts\Shafy-Reception-$version.apk" }
New-Item -ItemType Directory -Force (Split-Path -Parent $out) | Out-Null
Copy-Item -Force $built $out

$bt = Get-ChildItem (Join-Path $env:ANDROID_HOME 'build-tools') -Directory |
    Where-Object { $_.Name -match '^\d+\.\d+\.\d+$' } |
    Sort-Object { [version]$_.Name } -Descending | Select-Object -First 1
& (Join-Path $bt.FullName 'apksigner.bat') verify --min-sdk-version 21 -v $out
if ($LASTEXITCODE -ne 0) { throw 'APK signature verification failed' }
Write-Host "Signed APK ready: $out ($((Get-Item $out).Length) bytes)"
