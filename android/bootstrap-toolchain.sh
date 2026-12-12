#!/usr/bin/env bash
# Rebuilds every system-level dependency the APK build needs.
# Safe to re-run; each step is skipped when already present.
#   bash android/bootstrap-toolchain.sh
set -uo pipefail
W="$(cd "$(dirname "$(readlink -f "${BASH_SOURCE[0]}")")/.." && pwd)"
cd "$W"
export DEBIAN_FRONTEND=noninteractive

echo "########## 1/4 REA + Node 24 + procps ##########"
bash "$W/setup-rea.sh" 2>&1 | tail -12

echo "########## 2/4 apt: JDK 17, unzip, binutils, imagemagick, chrome libs ##########"
apt-get update -qq 2>&1 | tail -2
apt-get install -y -qq openjdk-17-jdk-headless unzip binutils imagemagick innoextract p7zip-full 2>&1 | tail -3
apt-get install -y -qq libnss3 libnspr4 libatk1.0-0 libatk-bridge2.0-0 libcups2 libdrm2 \
  libxkbcommon0 libxcomposite1 libxdamage1 libxfixes3 libxrandr2 libgbm1 libpango-1.0-0 \
  libcairo2 libasound2 libatspi2.0-0 fonts-liberation fonts-dejavu-core 2>&1 | tail -3

echo "########## 3/4 Android SDK (build-tools 34 + platform 34) ##########"
bash "$W/android/get-sdk.sh" 2>&1 | grep -vE "^\[|Unzipping|Downloading|Loading|Fetch|Computing" | tail -12

echo "########## 4/4 Chrome for Testing (UI verification via REA) ##########"
if [ ! -x /opt/chrome/chrome-linux64/chrome ]; then
  mkdir -p /opt/dl
  node -e '
  const fs=require("fs");const {Readable}=require("stream");const {pipeline}=require("stream/promises");
  (async()=>{const u="https://storage.googleapis.com/chrome-for-testing-public/158.0.8127.36/linux64/chrome-linux64.zip";
  const r=await fetch(u); if(!r.ok) throw new Error("HTTP "+r.status);
  await pipeline(Readable.fromWeb(r.body), fs.createWriteStream("/opt/dl/chrome.zip"));
  console.log("chrome zip bytes",fs.statSync("/opt/dl/chrome.zip").size);})().catch(e=>{console.error(e.message);process.exit(1)});'
  unzip -q -o /opt/dl/chrome.zip -d /opt/chrome
fi
/opt/chrome/chrome-linux64/chrome --version 2>&1 | head -1

echo "########## TOOLCHAIN READY ##########"
for t in rea java javac keytool unzip convert strings innoextract; do printf "%-12s %s\n" "$t" "$(command -v $t || echo MISSING)"; done
ls /opt/android-sdk/build-tools/34.0.0/aapt2 /opt/android-sdk/platforms/android-34/android.jar 2>&1
