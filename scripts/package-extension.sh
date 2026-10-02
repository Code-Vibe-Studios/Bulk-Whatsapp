#!/usr/bin/env bash
# Zips extension/ into extension.zip for the Chrome Web Store.
set -euo pipefail
cd "$(dirname "$0")/.."
rm -f extension.zip
(cd extension && zip -qr ../extension.zip . -x '*.DS_Store')
echo "extension.zip ($(jq -r .version extension/manifest.json 2>/dev/null || echo '?'))"
