# CowPulse

Edge-AI cattle collar app. Collars send activity readings to Supabase; a small TFLite
model classifies each cow's day as **Normal / Possible Estrus / Health Concern / Monitor**.
Final-year project. See also `AGENTS.md` (Expo rules: use `npx expo install`, check versioned docs).

## Stack & layout
- Expo (SDK 58) + **Expo Router**. All code lives in `src/`; `@/` = `src/`.
- Routes in `src/app/` only (every file is a screen). Non-route code goes elsewhere:
  - `src/data/` – Supabase client (`supabase.ts`), query functions (`cows.ts`, `readings.ts`,
    `environment.ts` – queries only) and **TanStack Query hooks (`hooks.ts`)**: `useCows`,
    `useCowFeatures`, `useCowStatus`, `useHerdStatuses` (all cows, same cache as useCowStatus),
    `useEnvironment`, `useDailyActivity`, `useHerdDaily` (herd averages), `useEstrusHistory` (model on each
    past day, ≤ app day), `useRefreshAll`. Alerts = "Possible Estrus" only (Home and Herd agree).
    `QueryProvider` wraps the root layout and persists the query cache (AsyncStorage, 7 days; cleared
    on logout), so the app opens offline with the last data. Hooks report `isError` only when there is
    no saved data; `OfflineIndicator` (root layout) shows when saved data is on screen.
    Model failures throw `AIUnavailableError` (`src/lib/aiUnavailable.ts`): status hooks expose
    `aiUnavailable` + `readings` (no label) — show "AI unavailable", never a guessed status.
    Use `errorMessage()` from `@/lib/errors` for error text.
  - `src/lib/` – `config.ts` (`USE_DEMO_DAY`, `DEMO_DAY`, `getAppDay()`), `dates.ts`
  - `src/lib/envThresholds.ts` – barn sensor thresholds (normal / warning / critical; plain rules, no AI),
    documented in `docs/environment-thresholds.md` (keep both in step). Environment charts draw the
    normal range as a green band (`TrendChart` `band`); Home shows `EnvAlertCard` when the latest
    reading is outside normal (`useEnvironmentAlerts`). Screens get sensors + limits from
    `useEnvSensors`: MQ135/MQ4 limits are relative to the normal-air voltage = median of the last 7 days
    of Supabase readings, or `DEMO_MQ_NORMAL_V` when there are < 20 readings.
  - `src/components/` – shared UI (CowCard, StatusBadge, SectionHeader, Empty/Loading/ErrorState)
  - `src/theme/` – design tokens: colors, spacing, radii, typography, shadows
  - Use `getAppDay()` from `@/lib/config` as "today" (`USE_DEMO_DAY` true → 2026-10-18, where test data ends)
- **Backend:** Supabase (publishable key in `.env` as `EXPO_PUBLIC_SUPABASE_URL` /
  `EXPO_PUBLIC_SUPABASE_KEY`; `.env` is git-ignored). Never use the secret key in the app.
  Read from `cow_list` (created by `supabase/01_cow_list.sql`), `daily_cow_features`, `sensor_readings`. SQL lives in `supabase/*.sql` for the user to run — never run SQL or alter the DB from here.
- **Model:** `src/classify.native.ts` (react-native-fast-tflite) and `src/classify.web.ts`
  (tfjs + tfjs-tflite, loads `public/daily_model.tflite`), typed by `src/classify.d.ts`.
  Features come from `src/features.ts`. Don't edit `features.ts` or the `.tflite` files.
  Only `classify.native.ts` may import `react-native-fast-tflite` / nitro modules.
  `/model-test` is a hidden route that checks the 4 reference vectors (sequential + parallel).

## Targets
- **Web is the dev target for now** (`npx expo start --web`). Android phone comes later
  (needs a dev build because of native TFLite).
- Web pages are also server-rendered (`web.output: "server"`): no `window`/browser APIs at module scope.

## App rules
- **5 tabs** in `src/app/(tabs)/`, left → right: Herd, Analytics, **Home (centre, `index.tsx`, start
  screen `/`)**, Environment, Profile. Custom floating bar: `src/components/TabBar.tsx` (JS tabs
  from `expo-router/js-tabs`). Outside tabs (root Stack): `cow/[id].tsx`, `add-cow.tsx` (modal).
- Wrap screens in `ScreenContainer` (gradient, safe areas, centred max-width column, bottom
  padding that clears the tab bar). Lists that own their scroll use `useScreenBottomPadding()`.
- **English only.**
- **Show only `cow_id`** (e.g. `cow000`). Never show cow names or tags.
- **Screens never call Supabase or the model directly** — only through hooks in `src/data/hooks.ts`.
- Never classify a day after `getAppDay()`.
- Wording is advisory, never a diagnosis: "Possible estrus – check the cow",
  "Health concern – check this cow". Flag confidence < 0.6 as low confidence; < 7 days of
  history = "Learning baseline"; a day with no data = "No data", not a label.
- Show errors on screen instead of crashing or faking a result.

## Design
- Mockups: `./design/01-home.png` … `07-add-cow.png` (02-herd, 03-cow-details, 04-analytics,
  05-environment, 06-profile). Ignore the names/tags shown in them (we show cow_id).
- Use tokens from `@/theme` — no hard-coded colors/sizes in screens.
- Favor icons and small graphs over text. Icons: `@expo/vector-icons` only.
- `/components-demo`, `/charts-demo`, `/data-demo` are temporary preview/debug routes.

## Later phases
- Auth/login and Supabase RLS policies are a later phase — don't add them yet.

## Checks before declaring done
`npx tsc --noEmit` and `npx expo lint` (template files `app-tabs.web.tsx` and
`use-color-scheme.web.ts` have known pre-existing issues).
Tests: `npm test` (Jest, `src/__tests__/`), `npm run test:server` (node:test + supertest, temp users
file), `npm run test:model` (Python: TFLite reference vectors + identical model copies),
`supabase test db` (pgTAP in `supabase/tests/database/`, needs Docker; tests skip until the tables exist
in `supabase/migrations/`). Threshold states for tests: `src/environment/states.ts`; safety rules:
`src/lib/safety.ts`.
