# Builds a signed, installable APK from app/ on Windows, without Gradle.
#   powershell -ExecutionPolicy Bypass -File android/build-apk.ps1
#
# Mirror of build-apk.sh: aapt2 -> javac -> d8 -> classes.dex -> zipalign -> apksigner.
# Requires: JDK (javac/keytool), Android SDK build-tools 34.0.0 + platform 34.
# Set ANDROID_HOME (or ANDROID_SDK_ROOT) to the SDK; launcher icons are reused
# from app/android/res (regenerate them on Linux with android/make-icons.sh).
$ErrorActionPreference = "Stop"

$W = (Resolve-Path (Join-Path $PSScriptRoot "..")).Path
Set-Location $W
$SDK = if ($env:ANDROID_HOME) { $env:ANDROID_HOME } elseif ($env:ANDROID_SDK_ROOT) { $env:ANDROID_SDK_ROOT } else { Join-Path $env:LOCALAPPDATA "Android\Sdk" }
$BT = Join-Path $SDK "build-tools\34.0.0"
$AJ = Join-Path $SDK "platforms\android-34\android.jar"
$WORK = if ($env:APKWORK) { $env:APKWORK } else { Join-Path $env:TEMP "apkwork" }
$OUT = Join-Path $W "apk"

foreach ($f in @("$BT\aapt2.exe", "$BT\d8.bat", "$BT\zipalign.exe", "$BT\apksigner.bat", "$BT\aapt.exe", $AJ)) {
  if (-not (Test-Path $f)) { throw "missing $f - install build-tools;34.0.0 and platforms;android-34 via sdkmanager" }
}
if (-not (Get-Command javac -ErrorAction SilentlyContinue)) { throw "javac missing (install a JDK)" }
if (-not (Get-Command keytool -ErrorAction SilentlyContinue)) { throw "keytool missing (install a JDK)" }

if (Test-Path $WORK) { Remove-Item -Recurse -Force $WORK }
foreach ($d in "gen", "classes", "dex", "res") { New-Item -ItemType Directory -Force (Join-Path $WORK $d) | Out-Null }
New-Item -ItemType Directory -Force $OUT | Out-Null

function Step($n) { Write-Host "==> $n" }

Step "1/8 compile resources (aapt2)"
& "$BT\aapt2.exe" compile --dir "$W\app\android\res" -o "$WORK\res.zip"
if ($LASTEXITCODE -ne 0) { throw "aapt2 compile failed" }

Step "2/8 link resources + assets (aapt2)"
& "$BT\aapt2.exe" link -o "$WORK\base.apk" `
  -I $AJ `
  --manifest "$W\app\android\AndroidManifest.xml" `
  -R "$WORK\res.zip" `
  -A "$W\app\assets" `
  --java "$WORK\gen" `
  --min-sdk-version 21 --target-sdk-version 34 `
  --auto-add-overlay
if ($LASTEXITCODE -ne 0) { throw "aapt2 link failed" }

Step "3/8 javac"
$java = @(Get-ChildItem -Recurse -File -Filter *.java "$W\app\android\java", "$WORK\gen" | ForEach-Object { $_.FullName })
$eap = $ErrorActionPreference
$ErrorActionPreference = "Continue"
& javac -source 8 -target 8 -encoding UTF-8 -nowarn -bootclasspath $AJ -classpath $AJ -d "$WORK\classes" @java 2>&1 |
  Where-Object { $_ -notmatch "bootstrap class path|deprecat" } | ForEach-Object { Write-Host "    $_" }
$javacExit = $LASTEXITCODE
$ErrorActionPreference = $eap
if ($javacExit -ne 0) { throw "javac failed" }
$classes = @(Get-ChildItem -Recurse -File -Filter *.class "$WORK\classes")
Write-Host "    $($classes.Count) classes"

Step "4/8 dex (d8)"
& "$BT\d8.bat" --release --lib $AJ --min-api 21 --output "$WORK\dex" @($classes.FullName)
if ($LASTEXITCODE -ne 0) { throw "d8 failed" }

Step "5/8 package classes.dex"
Add-Type -AssemblyName System.IO.Compression.FileSystem
$zip = [System.IO.Compression.ZipFile]::Open("$WORK\base.apk", "Update")
try {
  if ($zip.GetEntry("classes.dex")) { throw "classes.dex already present" }
  [System.IO.Compression.ZipFileExtensions]::CreateEntryFromFile(
    $zip, "$WORK\dex\classes.dex", "classes.dex",
    [System.IO.Compression.CompressionLevel]::Optimal) | Out-Null
} finally { $zip.Dispose() }
Write-Host "    added classes.dex"

Step "6/8 zipalign"
& "$BT\zipalign.exe" -f -p 4 "$WORK\base.apk" "$WORK\aligned.apk"
if ($LASTEXITCODE -ne 0) { throw "zipalign failed" }

Step "7/8 sign"
$KS = "$OUT\hora.keystore"
if (-not (Test-Path $KS)) {
  & keytool -genkeypair -keystore $KS -alias hora -keyalg RSA -keysize 2048 `
    -validity 10950 -storepass hora123 -keypass hora123 `
    -dname "CN=Hora, OU=Offline Astrology, O=Hora, L=Local, ST=Local, C=IN"
  if ($LASTEXITCODE -ne 0) { throw "keytool failed" }
  Write-Host "    generated self-signed key: $KS (store/key pass: hora123)"
}
& "$BT\apksigner.bat" sign --ks $KS --ks-pass pass:hora123 --key-pass pass:hora123 `
  --ks-key-alias hora --v1-signing-enabled true --v2-signing-enabled true `
  --out "$OUT\Hora.apk" "$WORK\aligned.apk"
if ($LASTEXITCODE -ne 0) { throw "apksigner sign failed" }

Step "8/8 verify"
& "$BT\apksigner.bat" verify --print-certs "$OUT\Hora.apk" | Select-Object -First 6
& "$BT\aapt.exe" dump badging "$OUT\Hora.apk" | Select-String -Pattern "^package", "^application-label", "^sdkVersion", "^targetSdkVersion", "^uses-permission"
Write-Host ""
Get-ChildItem "$OUT\Hora.apk" | ForEach-Object { "APK: $($_.FullName) ($($_.Length) bytes)" }
