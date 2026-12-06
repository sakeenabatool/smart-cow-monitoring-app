#!/usr/bin/env bash
# Fails if a path that must never be committed is not ignored by .gitignore, or is already tracked.
set -euo pipefail

must_ignore=(
  .env
  .env.local
  .env.production
  server/.env
  server/data/users.json
  android/app/build/outputs/apk/release/app-release.apk
  android/app/build/outputs/bundle/release/app-release.aab
  release.keystore
  upload.jks
  coverage/lcov.info
  server/coverage/lcov.info
)
must_track=(.env.example server/.env.example)

fail=0
for p in "${must_ignore[@]}"; do
  if git check-ignore -q --no-index "$p"; then echo "ok       ignored  $p"; else echo "FAIL     not ignored: $p"; fail=1; fi
done
for p in "${must_track[@]}"; do
  if git check-ignore -q --no-index "$p"; then echo "FAIL     $p is ignored but must stay committable"; fail=1; else echo "ok       allowed  $p"; fi
done

# Nothing secret-shaped may already be tracked (ignore rules do not untrack files).
tracked=$(git ls-files | grep -E '(^|/)\.env($|\.)|(^|/)users\.json$|\.(keystore|jks|p12|p8|pem|key)$' | grep -vE '\.env\.example$' || true)
if [ -n "$tracked" ]; then echo "FAIL     tracked secret-shaped files:"; echo "$tracked"; fail=1; else echo "ok       no secret-shaped files tracked"; fi

exit $fail
