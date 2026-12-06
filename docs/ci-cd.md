# CI/CD

Two GitHub Actions workflows. Every job fails when something is actually wrong. Two jobs, database
and firmware, warn and skip while the code they check is not in the repository yet.

## `ci.yml`: every push, and pull requests to `main`

A newer push to the same branch or pull request cancels the older run. Node comes from `.nvmrc`
(24), and installs use `npm ci` with the npm cache.

| Job | What it does | What it protects against | Run it locally |
|---|---|---|---|
| **app** | `expo lint`, `tsc --noEmit`, Jest with coverage (uploaded as the `coverage-app` artifact), `expo export --platform web` | Lint and type errors. Broken feature maths (the 11 model inputs). Safety rules that stop showing "No data", "Learning baseline", "Low confidence" or "AI unavailable". Wrong barn thresholds. Android rules that disagree with the model's reference labels. A web build that no longer compiles. | `npx expo lint && npx tsc --noEmit && npx jest --coverage && npx expo export --platform web` |
| **server** | node:test + supertest on `server/` | Sign-up and login regressions. Duplicate accounts. Wrong passwords accepted. Missing, forged, expired or revoked tokens accepted. Passwords stored in plain text. Tests touching the real `users.json`. | `npm run test:server` |
| **model** | `scripts/check_model.py`: runs the 4 reference vectors from `test-data/model_reference_vectors.json` through `assets/daily_model.tflite`, and checks `assets/` and `public/` are byte-identical | A retrained, corrupted or swapped model. The web and Android copies drifting apart. | `pip install -r scripts/requirements-model.txt` (or TensorFlow), then `npm run test:model` |
| **database** | `supabase start`, `supabase db reset` (applies `supabase/migrations/`), `supabase test db` (pgTAP in `supabase/tests/database/`) | Row-level security holes: farmer A seeing farmer B's cows, readings or alerts; the anonymous key writing data; the gateway role reading or changing data. Duplicate collar readings. | Docker + Supabase CLI: `supabase start && supabase db reset && supabase test db` |
| **firmware** | `arduino-cli compile` for every `.ino`: collar → `arduino:avr:uno` (ATmega328P), gateway and environment node → `esp32:esp32:esp32`. Libraries come from `libraries.txt` next to the sketch and from its `#include`s. | Sketches that no longer compile: syntax errors, missing libraries, wrong board. | `bash scripts/compile-firmware.sh collar arduino:avr:uno` (needs arduino-cli and the cores) |
| **security** | gitleaks over the full git history (values redacted in the log), `npm audit --audit-level=high` for the app and `server/`, `scripts/check-gitignore.sh` | Secrets committed in any commit. Known high or critical dependency vulnerabilities. `.env` files, `users.json`, keystores, APKs or coverage output not being ignored. | `gitleaks git --redact --log-opts="--all" .`, `npm audit --audit-level=high`, `bash scripts/check-gitignore.sh` |

### Current skips (they appear as warnings in the run)

- **database:** `supabase/migrations/` has no SQL yet, so the job warns and stops after the check.
  Once the schema is added, each pgTAP file checks for the tables, roles and policies it needs. A file
  whose pieces are still missing reports its tests as *skipped*, with the reason.
- **firmware:** the repository has no `.ino` sketches, so the job warns and stops.

## `release-apk.yml`: tags `v*`

1. **release-checks** runs `scripts/check-release-config.mjs`. The release is blocked if Android
   cleartext (HTTP) traffic is allowed, or if the demo account's credentials appear in the app.
2. **build-apk** builds the `preview` profile from `eas.json`:
   - It uses **`eas build --local`** on the GitHub runner, so there is no wait in the EAS queue.
   - EAS still provides the signing keystore and the preview environment variables.
   - `EXPO_TOKEN` comes only from the repository secret and is never written to a file.
   - If the local build stops working, run the workflow manually with mode **cloud** to build on
     EAS instead.
   - The APK is uploaded as an artifact and attached to the GitHub Release for the tag.

To release: add the `EXPO_TOKEN` secret, then run `git tag v1.0.0 && git push origin v1.0.0`.

### Release build settings

`app.json` currently sets `expo-build-properties → android.usesCleartextTraffic: true` so a phone can
reach the local HTTP auth server. While it is set, **the release gate fails on purpose**. It should
only be on for development builds. One way: move the setting into `app.config.ts`, keyed on the EAS
build profile:

| Profile | Cleartext | API URL |
|---|---|---|
| development | allowed (LAN auth server) | `http://<laptop-ip>:4000` |
| preview | off | HTTPS backend |
| production | off | HTTPS backend |

The preview profile's `EXPO_PUBLIC_API_URL` on EAS is also plain HTTP today. It needs an HTTPS
address before a preview APK can log in with cleartext turned off.

## Other automation

- **Dependabot** (`.github/dependabot.yml`): weekly updates for npm (root and `server/`) and GitHub
  Actions. Major upgrades of Expo and React Native wait for a deliberate SDK upgrade.
- **Pull request template**: a checklist for tests, no secrets, and screenshots of UI changes.
