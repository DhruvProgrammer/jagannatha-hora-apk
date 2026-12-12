#!/usr/bin/env bash
# Fetches the Android SDK pieces needed to build the APK without Gradle.
set -euo pipefail
export ANDROID_HOME=/opt/android-sdk
export ANDROID_SDK_ROOT=/opt/android-sdk
mkdir -p "$ANDROID_HOME/cmdline-tools" /opt/dl
cd /opt/dl

if [ ! -x "$ANDROID_HOME/cmdline-tools/latest/bin/sdkmanager" ]; then
  echo "== downloading commandline tools =="
  node -e '
  const fs=require("fs");const {Readable}=require("stream");const {pipeline}=require("stream/promises");
  (async()=>{const r=await fetch("https://dl.google.com/android/repository/commandlinetools-linux-11076708_latest.zip");
  if(!r.ok) throw new Error("HTTP "+r.status);
  await pipeline(Readable.fromWeb(r.body), fs.createWriteStream("/opt/dl/cmdtools.zip"));
  console.log("cmdtools bytes", fs.statSync("/opt/dl/cmdtools.zip").size);})().catch(e=>{console.error(e.message);process.exit(1)});'
  rm -rf /opt/dl/cmdline-tools
  unzip -q cmdtools.zip -d /opt/dl
  rm -rf "$ANDROID_HOME/cmdline-tools/latest"
  mv /opt/dl/cmdline-tools "$ANDROID_HOME/cmdline-tools/latest"
fi

SDKM="$ANDROID_HOME/cmdline-tools/latest/bin/sdkmanager"
echo "== accepting licences =="
yes | "$SDKM" --sdk_root="$ANDROID_HOME" --licenses > /opt/dl/licences.log 2>&1 || true
echo "== installing build-tools + platform =="
"$SDKM" --sdk_root="$ANDROID_HOME" "build-tools;34.0.0" "platforms;android-34" 2>&1 | tail -20
echo "== SDK READY =="
ls "$ANDROID_HOME/build-tools/34.0.0/" | head -20
ls "$ANDROID_HOME/platforms/"
