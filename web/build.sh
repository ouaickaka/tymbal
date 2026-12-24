#!/bin/sh
# Makes web/tymbal.js: the engine, compiled to WebAssembly, and web/source.js in one file.
# Needs blood and wasm-ld (part of lld), or BLOOD_WASM_LD set to one.
set -eu
cd "$(dirname "$0")/.."
blood=${BLOOD:-blood}
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
"$blood" build tymbal_web --target wasm32-unknown-unknown --emit cdylib --release --opt z -o "$tmp/tymbal.wasm" >/dev/null
{
  echo "// Made by web/build.sh. Edit web/source.js."
  cat web/source.js
  printf "\nconst WASM = '%s';\n" "$(base64 < "$tmp/tymbal.wasm" | tr -d '\n')"
} > web/tymbal.js
echo "web/tymbal.js, $(wc -c < web/tymbal.js | tr -d ' ') bytes, $(gzip -9c web/tymbal.js | wc -c | tr -d ' ') compressed"
