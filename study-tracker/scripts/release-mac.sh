#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")/.."

if [[ "$(uname -m)" != arm64 ]]; then
  echo 'Build on Apple Silicon with a native arm64 Python environment.' >&2
  exit 1
fi
if ! security find-identity -v -p codesigning | grep 'Developer ID Application:' >/dev/null; then
  echo 'Install a Developer ID Application certificate first. For local testing use npm run build:mac.' >&2
  exit 1
fi
: "${APPLE_KEYCHAIN_PROFILE:?Set APPLE_KEYCHAIN_PROFILE to your notarytool profile}"
version=$(node -p 'require("./package.json").version')
output="dist/release/$version"
npm run build:backend
npm run build
node_modules/.bin/electron-builder --config electron-builder.release.yml --mac --arm64 \
  --publish never

app="$output/mac-arm64/Study Tracker.app"
codesign --verify --strict --deep "$app"
codesign -dv "$app" 2>&1 | grep '^Authority=Developer ID Application:'
xcrun stapler validate "$app"
spctl --assess --type execute "$app"
test -s "$app/Contents/Resources/app-update.yml"
test -s "$output/latest-mac.yml"
for artifact in "$output/Study-Tracker-$version-arm64.zip" "$output/Study-Tracker-arm64.dmg"; do
  test -s "$artifact"
  test -s "$artifact.blockmap"
  grep -F "$(basename "$artifact")" "$output/latest-mac.yml" >/dev/null
  hash=$(openssl dgst -sha512 -binary "$artifact" | openssl base64 -A)
  grep -F "sha512: $hash" "$output/latest-mac.yml" >/dev/null
done
echo "Verified $output. Nothing has been published."
