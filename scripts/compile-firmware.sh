#!/usr/bin/env bash
# Compile-checks every Arduino sketch of one kind with arduino-cli (no upload).
#   usage: scripts/compile-firmware.sh <kind> <fqbn>
#   kind = collar | gateway | environment (matched against the sketch path, case-insensitive)
# Libraries: an optional libraries.txt next to the .ino (one `arduino-cli lib install` name per line,
# e.g. `DHT sensor library@1.4.6`) is installed first; then every #include <X.h> is tried as a library
# name. A missing library makes the compile fail, which is the point of this check.
set -euo pipefail
kind=$1 fqbn=$2

mapfile -t sketches < <(git ls-files '*.ino' | grep -i "$kind" || true)
if [ ${#sketches[@]} -eq 0 ]; then
  echo "::notice title=Firmware ($kind)::No $kind sketch in the repository."
  exit 0
fi

for ino in "${sketches[@]}"; do
  dir=$(dirname "$ino")
  echo "::group::$ino → $fqbn"
  if [ -f "$dir/libraries.txt" ]; then
    grep -vE '^\s*(#|$)' "$dir/libraries.txt" | while IFS= read -r lib; do arduino-cli lib install "$lib"; done
  fi
  grep -hoE '^\s*#\s*include\s*<[^>]+\.h>' "$dir"/*.ino "$dir"/*.h "$dir"/*.cpp 2>/dev/null \
    | sed -E 's/.*<([^>]+)\.h>.*/\1/' | sort -u | while IFS= read -r header; do
      arduino-cli lib install "$header" >/dev/null 2>&1 && echo "installed library: $header" || true
    done
  arduino-cli compile --fqbn "$fqbn" --warnings default "$dir"
  echo "::endgroup::"
done
