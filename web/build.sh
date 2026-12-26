#!/bin/sh
# Makes web/bruit.js: the engine, compiled to WebAssembly, and web/source.js in one file.
# Needs blood and wasm-ld (part of lld), or BLOOD_WASM_LD set to one.
set -eu
cd "$(dirname "$0")/.."
blood=${BLOOD:-blood}
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
"$blood" build bruit_web --target wasm32-unknown-unknown --emit cdylib --release --opt z -o "$tmp/bruit.wasm" >/dev/null
{
  echo "// Made by web/build.sh. Edit web/source.js."
  cat web/source.js
  printf "\nconst WASM = '%s';\n" "$(base64 < "$tmp/bruit.wasm" | tr -d '\n')"
} > web/bruit.js
echo "web/bruit.js, $(wc -c < web/bruit.js | tr -d ' ') bytes, $(gzip -9c web/bruit.js | wc -c | tr -d ' ') compressed"
