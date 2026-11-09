#!/bin/bash
# Builds ../Velvet-Northflank-Kit/ (Dockerfile + velvet-app.zip) from this folder.
set -e
cd "$(dirname "$0")/.."
OUT=../Velvet-Northflank-Kit
rm -rf "$OUT"; mkdir -p "$OUT"
rm -f /tmp/velvet-app.zip
zip -qr /tmp/velvet-app.zip . -x "data/*" "android/*" "admin-setup.json" "hosting.json" ".env.example" "*pointer-private*" "node_modules/*" ".cache/*" "tests/*" ".git/*" "Dockerfile" "*.sqlite*" "backups/*" "Velvet-Royale.apk" "*.md" "*.txt"
mv /tmp/velvet-app.zip "$OUT/velvet-app.zip"
cp Dockerfile "$OUT/Dockerfile"
ls -la "$OUT"
