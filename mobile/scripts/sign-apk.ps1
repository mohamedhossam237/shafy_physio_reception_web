# Signs the Gradle release APK so Android will install it.
# An unsigned APK (app-release-unsigned.apk) is rejected by Android with
# "App not installed as package appears to be invalid" - never share that file.
#
# Usage (after `gradlew assembleRelease` in mobile/android):
#   powershell -ExecutionPolicy Bypass -File mobile\scripts\sign-apk.ps1
param(
    [string]$InputApk,
    [string]$OutputApk,
    [string]$BuildToolsVersion
)

$ErrorActionPreference = 'Stop'
$mobile = Split-Path -Parent $PSScriptRoot
if (-not $InputApk) { $InputApk = Join-Path $mobile 'android\app\build\outputs\apk\release\app-release-unsigned.apk' }
if (-not (Test-Path $InputApk)) { throw "Unsigned APK not found: $InputApk. Run gradlew assembleRelease first." }

$version = (Get-Content (Join-Path $mobile 'app.json') -Raw | ConvertFrom-Json).expo.version
if (-not $OutputApk) { $OutputApk = Join-Path $mobile "artifacts\Shafy-Reception-$version.apk" }
New-Item -ItemType Directory -Force (Split-Path -Parent $OutputApk) | Out-Null

$sdk = if ($env:ANDROID_HOME) { $env:ANDROID_HOME } else { Join-Path $env:LOCALAPPDATA 'Android\Sdk' }
if (-not $BuildToolsVersion) {
    $BuildToolsVersion = (Get-ChildItem (Join-Path $sdk 'build-tools') -Directory |
        Where-Object { $_.Name -match '^\d+\.\d+\.\d+$' } |
        Sort-Object { [version]$_.Name } -Descending | Select-Object -First 1).Name
}
$bt = Join-Path $sdk "build-tools\$BuildToolsVersion"
$zipalign = Join-Path $bt 'zipalign.exe'
$apksigner = Join-Path $bt 'apksigner.bat'

$signingDir = Join-Path $mobile '.android-signing'
$keystore = Join-Path $signingDir 'shafy-internal.p12'
# The store password is DPAPI-encrypted for the current Windows user.
$secure = ConvertTo-SecureString ((Get-Content (Join-Path $signingDir 'store-password.dpapi') -Raw).Trim())
$plain = [Runtime.InteropServices.Marshal]::PtrToStringAuto([Runtime.InteropServices.Marshal]::SecureStringToBSTR($secure))

$aligned = Join-Path $env:TEMP "shafy-aligned-$PID.apk"
try {
    # -P 16: 16 KB page alignment for native libraries (required on newer Android devices).
    & $zipalign -f -P 16 4 $InputApk $aligned
    if ($LASTEXITCODE -ne 0) { throw 'zipalign failed' }

    $env:SHAFY_KS_PASS = $plain
    & $apksigner sign --ks $keystore --ks-type PKCS12 --ks-pass env:SHAFY_KS_PASS `
        --v1-signing-enabled true --v2-signing-enabled true --v3-signing-enabled true `
        --out $OutputApk $aligned
    if ($LASTEXITCODE -ne 0) { throw 'apksigner sign failed' }
} finally {
    Remove-Item Env:SHAFY_KS_PASS -ErrorAction SilentlyContinue
    Remove-Item $aligned -ErrorAction SilentlyContinue
}

& $apksigner verify --verbose $OutputApk
if ($LASTEXITCODE -ne 0) { throw 'Signed APK failed verification' }
Remove-Item "$OutputApk.idsig" -ErrorAction SilentlyContinue
Write-Host "Signed APK: $OutputApk"
