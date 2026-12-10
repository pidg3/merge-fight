#!/usr/bin/env bash
# Installs the Android command-line SDK needed to build the APK on Linux.
# Usage: ANDROID_HOME=/opt/android-sdk ./scripts/setup-android-sdk.sh
set -euo pipefail

ANDROID_HOME="${ANDROID_HOME:-/opt/android-sdk}"
CMDTOOLS_URL="https://dl.google.com/android/repository/commandlinetools-linux-11076708_latest.zip"

if [ ! -x "$ANDROID_HOME/cmdline-tools/latest/bin/sdkmanager" ]; then
  echo "Downloading Android command-line tools into $ANDROID_HOME"
  tmp="$(mktemp -d)"
  curl -sSL -o "$tmp/cmdtools.zip" "$CMDTOOLS_URL"
  unzip -q "$tmp/cmdtools.zip" -d "$tmp"
  mkdir -p "$ANDROID_HOME/cmdline-tools"
  rm -rf "$ANDROID_HOME/cmdline-tools/latest"
  mv "$tmp/cmdline-tools" "$ANDROID_HOME/cmdline-tools/latest"
  rm -rf "$tmp"
fi

SDKMANAGER="$ANDROID_HOME/cmdline-tools/latest/bin/sdkmanager"
yes | "$SDKMANAGER" --licenses > /dev/null 2>&1 || true
# Keep in step with compileSdkVersion in android/variables.gradle
"$SDKMANAGER" "platform-tools" "platforms;android-37.0" "build-tools;36.0.0" > /dev/null

echo "Android SDK ready at $ANDROID_HOME"
echo "Remember: export ANDROID_HOME=$ANDROID_HOME"
