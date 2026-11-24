# CowPulse auth server (local, development only)

A small Node + Express server that handles sign-up and log-in for the CowPulse app.
Users are stored in `data/users.json`. It does **not** use Supabase Auth, and it does not touch
any Supabase data (the app still reads cow data from Supabase directly).

## Run

```bash
npm install          # once, inside server/
npm start            # http://0.0.0.0:4000
```

From the project root, one command starts this server and the Expo web app together:

```bash
npm run server:install   # once
npm run dev
```

On first run the server:

- creates `data/users.json` (an empty array) if it is missing;
- creates `server/.env` with a random `JWT_SECRET` if none is set (see `.env.example`);
- seeds a demo account and prints its credentials in the console:
  `demo@cowpulse.com` / `cowpulse123`.

`data/users.json` and `.env` are git-ignored.

## API

All bodies are JSON. Errors are `{ "error": CODE, "message": text }`.

| Method | Path | Body / header | Success |
|---|---|---|---|
| POST | `/auth/signup` | `{ name, email, password }` | `201 { token, user }` |
| POST | `/auth/login` | `{ email, password }` | `200 { token, user }` |
| GET | `/auth/me` | `Authorization: Bearer <token>` | `200 { user }` |
| POST | `/auth/logout` | `Authorization: Bearer <token>` | `200 { ok: true }` |
| GET | `/health` | – | `200 { ok: true }` |

`user` is `{ id, name, email, createdAt }`. The password hash and salt are never returned.

Error codes: `EMAIL_TAKEN` (409, emails compared case-insensitively), `WEAK_PASSWORD` (under 6
characters), `INVALID_EMAIL`, `INVALID_NAME`, `INVALID_CREDENTIALS` (401, same message for an
unknown email and a wrong password), `NO_TOKEN` / `BAD_TOKEN` / `TOKEN_EXPIRED` / `TOKEN_REVOKED` (401).

## Security notes

- Passwords: scrypt with a random 16-byte salt per user, compared in constant time. Plain-text
  passwords are never stored or logged.
- Tokens: HS256 JWTs signed with `JWT_SECRET`, valid for 7 days.
- Logout puts the token's id on a deny-list kept **in memory** until the token expires. A server
  restart forgets the list; the app deletes its copy of the token on logout anyway.
- `users.json` is written to a temp file and then renamed, so a crash never leaves it half-written.
- CORS is open to any origin and there is no rate limiting: this is a local dev server, not a
  production backend.

## Using it from a phone

`localhost` on a phone is the phone itself. Set `EXPO_PUBLIC_API_URL` in the app's `.env` to your
computer's LAN address (for example `http://192.168.1.20:4000`; Android emulator:
`http://10.0.2.2:4000`) and restart Expo.

Android blocks plain HTTP by default, so `app.json` sets
`expo-build-properties → android.usesCleartextTraffic: true` for development builds.
**Remove that setting when the app moves to a real HTTPS backend.**
