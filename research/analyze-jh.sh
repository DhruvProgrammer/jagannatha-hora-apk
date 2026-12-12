#!/usr/bin/env bash
# Reproducible static-analysis pipeline for Jagannatha Hora 8.0.
#   bash research/analyze-jh.sh
# Needs: rea (setup-rea.sh), unzip, innoextract, binutils, file.
set -euo pipefail
W="$(cd "$(dirname "$(readlink -f "${BASH_SOURCE[0]}")")/.." && pwd)"
cd "$W"
URL="https://www.vedicastrologer.org/jh/jh_full_install.zip"
DL=/opt/dl; APP=/opt/jh/app; OUT="$W/research"
mkdir -p "$DL" /opt/jh "$OUT"

command -v rea >/dev/null || { echo "run: bash setup-rea.sh" >&2; exit 1; }
export DEBIAN_FRONTEND=noninteractive
command -v innoextract >/dev/null || apt-get install -y -qq innoextract binutils file unzip

echo "==> download"
if [ ! -f "$DL/jh_full_install.zip" ]; then
  node -e '
  const fs=require("fs");const {Readable}=require("stream");const {pipeline}=require("stream/promises");
  (async()=>{const r=await fetch(process.argv[1]); if(!r.ok) throw new Error("HTTP "+r.status);
  await pipeline(Readable.fromWeb(r.body), fs.createWriteStream(process.argv[2]));
  console.log("bytes", fs.statSync(process.argv[2]).size);})().catch(e=>{console.error(e.message);process.exit(1)});' \
  "$URL" "$DL/jh_full_install.zip"
fi
sha256sum "$DL/jh_full_install.zip"

echo "==> REA: extract the ZIP container"
[ -d /opt/jh/unzipped ] || rea extract-artifact "$DL/jh_full_install.zip" --output-root /opt/jh/unzipped >/dev/null

echo "==> REA: inspect the installer (raise the 64 MiB read budget)"
rea inspect-artifact /opt/jh/unzipped/jh_full_install.exe --detail summary \
  --evidence_output "$OUT/jh-installer-artifact.json" >/dev/null 2>&1 || true
grep -a -o -m2 -E "Inno Setup (Setup Data|Messages) \([0-9.]+\)" /opt/jh/unzipped/jh_full_install.exe | sort -u

echo "==> innoextract payload"
[ -d "$APP" ] || innoextract --silent --output-dir "$APP" /opt/jh/unzipped/jh_full_install.exe
B="$APP/app/bin"
file "$B/jhora.exe" "$B/swedll32.dll"

echo "==> REA: PE imports / hardening / exports"
rea inspect-pe-imports      "$B/jhora.exe"    --format json > "$OUT/jhora-pe-imports.json"
rea inspect-binary-hardening "$B/jhora.exe"   --format json > "$OUT/jhora-hardening.json"
rea inspect-native-exports  "$B/swedll32.dll" --format json > "$OUT/swedll32-exports.json"
rea inspect-pe-imports      "$B/swedll32.dll" --format json > "$OUT/swedll32-imports.json"

echo "==> toolchain + feature strings"
strings -n 6 "$B/jhora.exe" | grep -aiE "microsoft visual|borland|delphi" | sort -u | head -3
echo "dasa systems: $(strings -n 6 "$B/jhora.exe" | grep -aoE '[A-Za-z]+ dasa' | sort -u | wc -l)"
strings -n 8 "$B/swedll32.dll" | grep -a "Spica" | head -1
head -c 120 "$APP/app/jhcore/ephe/semo_18.se1" | tr -d '\0' | head -3

echo "==> atlas decode"
python3 "$W/research/decode-atlas.py" "$APP/app/jhcore/atlas/jhlite.adb" --country IN --limit 8

echo "DONE — evidence in $OUT"
