// Release safety gate, run before an APK is built (release-apk.yml). Fails the release if:
//   1. the resolved Expo config allows cleartext (plain HTTP) traffic on Android, or
//   2. the demo account's credentials appear anywhere in the app's source or config.
// Usage: node scripts/check-release-config.mjs   (needs `npm ci` for `npx expo config`)
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';

const failures = [];

// 1) Cleartext traffic
const config = JSON.parse(
  execFileSync('npx', ['expo', 'config', '--json', '--type', 'public'], { encoding: 'utf8', shell: process.platform === 'win32' }),
);
const buildProps = (config.plugins ?? []).find((p) => Array.isArray(p) && p[0] === 'expo-build-properties')?.[1];
const cleartext = buildProps?.android?.usesCleartextTraffic === true || config.android?.usesCleartextTraffic === true;
if (cleartext) {
  failures.push(
    'Android cleartext (plain HTTP) traffic is allowed: expo-build-properties → android.usesCleartextTraffic is true. ' +
      'Release builds must use HTTPS only. See docs/ci-cd.md ("Release build settings").',
  );
} else {
  console.log('ok    cleartext traffic is off');
}

// 2) Demo account: take its credentials from the dev server so the check stays in step with it.
const serverApp = readFileSync('server/src/app.js', 'utf8');
const demoEmail = serverApp.match(/email:\s*'([^']+)'/)?.[1];
const demoPassword = serverApp.match(/password:\s*'([^']+)'/)?.[1];
if (!demoEmail || !demoPassword) {
  failures.push('Could not read the demo account from server/src/app.js; update scripts/check-release-config.mjs.');
} else {
  const files = execFileSync('git', ['ls-files', 'src', 'app.json', 'eas.json', 'app.config.*'], { encoding: 'utf8' })
    .split('\n')
    .filter(Boolean);
  const hits = files.filter((f) => {
    const text = readFileSync(f, 'utf8');
    return text.includes(demoEmail) || text.includes(demoPassword);
  });
  if (hits.length) failures.push(`Demo account credentials appear in the app: ${hits.join(', ')}`);
  else console.log(`ok    demo account not used by the app (${files.length} files checked)`);
}

if (failures.length) {
  for (const f of failures) console.log(`::error title=Release blocked::${f}`);
  process.exit(1);
}
console.log('Release configuration is safe to build.');
