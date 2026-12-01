#!/usr/bin/env bash
# Đóng gói tiện ích để nộp Chrome Web Store: dist/quay-phim-<bản>.zip
# Bản lấy từ "version" trong extension/manifest.json. Kiểm cú pháp JS + JSON trước khi nén.
set -euo pipefail
cd "$(dirname "$0")"
BAN=$(node -p "require('./extension/manifest.json').version")
for f in extension/*.js; do node --check "$f"; done
node -e "JSON.parse(require('fs').readFileSync('extension/manifest.json','utf8'))"
mkdir -p dist
OUT="dist/quay-phim-$BAN.zip"
rm -f "$OUT"
(cd extension && zip -q -r -9 "../$OUT" . -x '.*')
echo "$OUT ($(du -h "$OUT" | cut -f1))"
unzip -l "$OUT" | tail -n +4 | head -n -2 | awk '{print "  " $4}'
