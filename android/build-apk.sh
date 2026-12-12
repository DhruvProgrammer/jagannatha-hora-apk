#!/usr/bin/env bash
# Builds a signed, installable APK from app/ without Gradle.
#   bash android/build-apk.sh
# Requires: JDK 17, unzip, imagemagick, Android SDK (see bootstrap-toolchain.sh)
set -euo pipefail

W="$(cd "$(dirname "$(readlink -f "${BASH_SOURCE[0]}")")/.." && pwd)"
cd "$W"
SDK="${ANDROID_HOME:-/opt/android-sdk}"
BT="$SDK/build-tools/34.0.0"
AJ="$SDK/platforms/android-34/android.jar"
WORK="${WORK:-/tmp/apkwork}"
OUT="$W/apk"
APP_ID="org.hora.vedic"

for f in "$BT/aapt2" "$BT/d8" "$BT/zipalign" "$BT/apksigner" "$AJ"; do
  [ -e "$f" ] || { echo "missing $f — run: bash android/bootstrap-toolchain.sh" >&2; exit 1; }
done
command -v javac >/dev/null || { echo "javac missing" >&2; exit 1; }
command -v convert >/dev/null || { echo "imagemagick missing" >&2; exit 1; }

rm -rf "$WORK"; mkdir -p "$WORK/gen" "$WORK/classes" "$WORK/dex" "$WORK/res" "$OUT"

echo "==> 1/8 launcher icons"
bash "$W/android/make-icons.sh"

echo "==> 2/8 compile resources (aapt2)"
"$BT/aapt2" compile --dir "$W/app/android/res" -o "$WORK/res.zip"

echo "==> 3/8 link resources + assets (aapt2)"
"$BT/aapt2" link -o "$WORK/base.apk" \
  -I "$AJ" \
  --manifest "$W/app/android/AndroidManifest.xml" \
  -R "$WORK/res.zip" \
  -A "$W/app/assets" \
  --java "$WORK/gen" \
  --min-sdk-version 21 --target-sdk-version 34 \
  --auto-add-overlay

echo "==> 4/8 javac"
mapfile -t JAVA < <(find "$W/app/android/java" "$WORK/gen" -name '*.java')
javac -source 8 -target 8 -encoding UTF-8 -nowarn \
  -bootclasspath "$AJ" -classpath "$AJ" \
  -d "$WORK/classes" "${JAVA[@]}" 2>&1 | grep -v "bootstrap class path" || true
echo "    $(find "$WORK/classes" -name '*.class' | wc -l) classes"

echo "==> 5/8 dex (d8)"
mapfile -t CLASSES < <(find "$WORK/classes" -name '*.class')
"$BT/d8" --release --lib "$AJ" --min-api 21 --output "$WORK/dex" "${CLASSES[@]}"

echo "==> 6/8 package classes.dex"
python3 - "$WORK/base.apk" "$WORK/dex/classes.dex" <<'PY'
import sys, zipfile
apk, dex = sys.argv[1], sys.argv[2]
with zipfile.ZipFile(apk, "a", zipfile.ZIP_DEFLATED) as z:
    names = set(z.namelist())
    if "classes.dex" in names:
        raise SystemExit("classes.dex already present")
    z.write(dex, "classes.dex")
print("    added classes.dex")
PY

echo "==> 7/8 zipalign"
"$BT/zipalign" -f -p 4 "$WORK/base.apk" "$WORK/aligned.apk"

echo "==> 8/8 sign"
KS="$OUT/hora.keystore"
if [ ! -f "$KS" ]; then
  keytool -genkeypair -v -keystore "$KS" -alias hora -keyalg RSA -keysize 2048 \
    -validity 10950 -storepass hora123 -keypass hora123 \
    -dname "CN=Hora, OU=Offline Astrology, O=Hora, L=Local, ST=Local, C=IN" >/dev/null 2>&1
  echo "    generated self-signed key: $KS (store/key pass: hora123)"
fi
"$BT/apksigner" sign --ks "$KS" --ks-pass pass:hora123 --key-pass pass:hora123 \
  --ks-key-alias hora --v1-signing-enabled true --v2-signing-enabled true \
  --out "$OUT/Hora.apk" "$WORK/aligned.apk"

echo
echo "================= VERIFY ================="
"$BT/apksigner" verify --print-certs "$OUT/Hora.apk" | head -8
"$BT/aapt" dump badging "$OUT/Hora.apk" | grep -E "^package|^application-label|^launchable-activity|^sdkVersion|^targetSdkVersion|^uses-permission" || true
echo "--- contents ---"
python3 -c "
import zipfile,sys
z=zipfile.ZipFile('$OUT/Hora.apk')
items=sorted(z.infolist(), key=lambda i:-i.file_size)[:10]
for i in items: print(f'  {i.filename:44s} {i.file_size/1024:9.1f} KiB -> {i.compress_size/1024:8.1f} KiB')
print('  entries:', len(z.infolist()))
"
ls -la "$OUT/Hora.apk"
echo "APK: $OUT/Hora.apk"
