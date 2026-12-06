# CowPulse

[![CI](https://github.com/sakeenabatool/smart-cow-monitoring-app/actions/workflows/ci.yml/badge.svg)](https://github.com/sakeenabatool/smart-cow-monitoring-app/actions/workflows/ci.yml)

CowPulse is a herd-monitoring app for dairy farmers (final-year project). Each cow wears an activity
collar; the app turns each cow's daily walking distance and rumination time into a status –
**Normal, Possible Estrus, Health Concern or Monitor** – and watches the barn's temperature,
humidity, CO₂ and gas sensors. Results are advice ("Possible estrus – check the cow"), never a
diagnosis, and cows are shown only by their `cow_id`.

## Architecture

1. **Collars and barn sensors** send readings to **Supabase** (`collar_readings`, `sensor_readings`); daily per-cow features are read from `daily_cow_features`.
2. **The app** (Expo SDK 58, Expo Router, TypeScript) runs on the **web** and **Android**; screens read data only through TanStack Query hooks in `src/data/hooks.ts`, cached on the device for offline use.
3. **Classification** runs on the device: the web runs the TFLite model (`public/daily_model.tflite`) with tfjs; Android uses threshold rules on the same 11 features (`src/classify.native.ts`).
4. **Barn thresholds** are plain rules (`src/lib/envThresholds.ts`, `src/environment/states.ts`): Safe / Watch / Warning / Critical, shown as green bands and a Home alert.
5. **Login** uses a small local Node/Express server (`server/`, development only) with scrypt-hashed passwords and 7-day tokens.

## Run the app

```bash
cp .env.example .env              # fill in the Supabase URL and publishable key
npm install
npm run server:install            # once, for the auth server
npm run dev                       # auth server (port 4000) + Expo web
```

Android needs a development build (`npm run android`) or the APK from a GitHub Release.

## Run the tests

```bash
npm test                          # Jest: features, safety rules, thresholds, model files, Android rules
npm run test:server               # auth server: node:test + supertest (temporary users file)
npm run test:model                # Python: real TFLite model on the reference vectors
npx expo lint && npx tsc --noEmit
supabase test db                  # pgTAP database tests (needs Docker + Supabase CLI)
```

## CI/CD

Every push and every pull request to `main` runs [`.github/workflows/ci.yml`](.github/workflows/ci.yml):
**app** (lint, types, Jest with coverage, web build), **server**, **model**, **database** (pgTAP),
**firmware** (arduino-cli) and **security** (gitleaks, npm audit, .gitignore). Pushing a tag `v*`
runs [`release-apk.yml`](.github/workflows/release-apk.yml), which builds the Android APK and attaches
it to a GitHub Release. Details and local equivalents: [docs/ci-cd.md](docs/ci-cd.md).

More: [environment thresholds](docs/environment-thresholds.md).
