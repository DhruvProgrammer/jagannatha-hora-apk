#!/usr/bin/env bash
# One-shot: restore toolchain -> build+sign APK -> verify -> screenshot every tab.
# The sandbox is ephemeral, so install and build must happen in a single call.
set -uo pipefail
W="$(cd "$(dirname "$(readlink -f "${BASH_SOURCE[0]}")")/.." && pwd)"; cd "$W"
LOG="$W/verification/build-log.txt"; : > "$LOG"

echo "########## A. toolchain ##########" | tee -a "$LOG"
bash android/bootstrap-toolchain.sh >> "$LOG" 2>&1; echo "bootstrap exit=$?" | tee -a "$LOG"
tail -14 "$LOG"

echo "########## B. engine tests ##########" | tee -a "$LOG"
node app/tools/test-engine.mjs > verification/app-engine-tests.txt 2>&1
echo "engine exit=$? -> $(tail -1 verification/app-engine-tests.txt)" | tee -a "$LOG"
node app/tools/crosscheck.mjs > verification/app-ephemeris-crosscheck.txt 2>&1
echo "crosscheck exit=$? -> $(tail -1 verification/app-ephemeris-crosscheck.txt)" | tee -a "$LOG"

echo "########## C. build APK ##########" | tee -a "$LOG"
bash android/build-apk.sh >> "$LOG" 2>&1; echo "build exit=$?" | tee -a "$LOG"
BT=/opt/android-sdk/build-tools/34.0.0
$BT/apksigner verify --verbose --print-certs apk/Hora.apk 2>&1 | tee -a "$LOG"
$BT/zipalign -c -v 4 apk/Hora.apk >/dev/null 2>&1; echo "zipalign exit=$?" | tee -a "$LOG"
$BT/aapt2 dump badging apk/Hora.apk 2>/dev/null | head -4 | tee -a "$LOG"
ls -l apk/Hora.apk | tee -a "$LOG"; sha256sum apk/Hora.apk | tee -a "$LOG"

echo "########## D. UI verification ##########" | tee -a "$LOG"
nohup node app/tools/serve.mjs 8080 > /tmp/serve.log 2>&1 &
SRV=$!
nohup /opt/chrome/chrome-linux64/chrome --headless=new --no-sandbox --disable-gpu \
  --disable-dev-shm-usage --hide-scrollbars --remote-debugging-port=9222 \
  --user-data-dir=/tmp/cdp-profile http://127.0.0.1:8080/ > /tmp/chrome.log 2>&1 &
CHR=$!
for i in $(seq 1 30); do curl -s http://127.0.0.1:9222/json/version >/dev/null 2>&1 && break
  node -e "fetch('http://127.0.0.1:9222/json/version').then(()=>process.exit(0)).catch(()=>process.exit(1))" && break; sleep 1; done
sleep 4
node app/tools/ui-shots.mjs 9222 2>&1 | tee -a "$LOG"
kill $CHR $SRV 2>/dev/null
echo "########## DONE ##########" | tee -a "$LOG"
