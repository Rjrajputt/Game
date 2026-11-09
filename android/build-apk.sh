#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
: "${ANDROID_JAR:?Set ANDROID_JAR to the Android 35 android.jar}"
: "${BUILD_TOOLS:?Set BUILD_TOOLS to the Android build-tools 35 directory}"
: "${KEYSTORE:?Set KEYSTORE to your signing keystore path}"
: "${KEY_ALIAS:?Set KEY_ALIAS}"
: "${KEYSTORE_PASSWORD:?Set KEYSTORE_PASSWORD}"
KEY_PASSWORD="${KEY_PASSWORD:-$KEYSTORE_PASSWORD}"
OUTPUT="${OUTPUT:-$PWD/Velvet-Royale-Pilot.apk}"
mkdir -p build/classes build/dex
"$BUILD_TOOLS/aapt2" compile --dir res -o build/resources.zip
"$BUILD_TOOLS/aapt2" link -o build/unsigned.apk -I "$ANDROID_JAR" --manifest AndroidManifest.xml -A assets build/resources.zip
javac -encoding UTF-8 -source 8 -target 8 -classpath "$ANDROID_JAR" -d build/classes src/com/velvetarcade/demo/MainActivity.java
"$BUILD_TOOLS/d8" --lib "$ANDROID_JAR" --min-api 26 --output build/dex $(find build/classes -name '*.class')
(cd build/dex && zip -q -j ../unsigned.apk classes.dex)
"$BUILD_TOOLS/zipalign" -f -p 4 build/unsigned.apk build/aligned.apk
export KEYSTORE_PASSWORD KEY_PASSWORD
"$BUILD_TOOLS/apksigner" sign --ks "$KEYSTORE" --ks-key-alias "$KEY_ALIAS" --ks-pass env:KEYSTORE_PASSWORD --key-pass env:KEY_PASSWORD --out "$OUTPUT" build/aligned.apk
"$BUILD_TOOLS/apksigner" verify --verbose "$OUTPUT"
echo "Built: $OUTPUT"
