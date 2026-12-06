# Smart Cow Monitoring App - Backend Server

A lightweight Node.js + Express server that provides authentication and API services for the Smart Cow Monitoring App.

## Overview

This server handles:
- User authentication (sign-up, login, logout)
- JWT token management
- User profile management
- Development-focused local storage (can be extended to production databases)

The server is designed for development and can be extended to support production deployments with Supabase or other databases.

## Quick Start

### Installation

Install dependencies (run once):

```bash
npm install
```

### Configuration

The server uses environment variables for configuration. Create a `.env` file:

```bash
cp .env.example .env
```

On first run, if `.env` is missing, the server automatically:
- Creates `.env` with a random `JWT_SECRET`
- Creates `data/users.json` (empty array) for local user storage
- Seeds a demo account: `demo@cowpulse.com` / `cowpulse123`

### Running the Server

Start the server locally:

```bash
npm start
# Server runs at http://0.0.0.0:4000
```

Or from the project root, start both server and Expo app together:

```bash
npm run server:install   # once only
npm run dev
```

## API Reference

All requests and responses use JSON format.

### Error Response Format

```json
{
  "error": "ERROR_CODE",
  "message": "Human readable error description"
}
```

### Endpoints

#### Authentication

| Method | Path | Body | Success Response | Status |
|--------|------|------|------------------|--------|
| POST | `/auth/signup` | `{ name, email, password }` | `{ token, user }` | 201 |
| POST | `/auth/login` | `{ email, password }` | `{ token, user }` | 200 |
| GET | `/auth/me` | Header: `Authorization: Bearer <token>` | `{ user }` | 200 |
| POST | `/auth/logout` | Header: `Authorization: Bearer <token>` | `{ ok: true }` | 200 |

#### Health Check

| Method | Path | Description | Response | Status |
|--------|------|-------------|----------|--------|
| GET | `/health` | Server health check | `{ ok: true }` | 200 |

### User Object

```json
{
  "id": "unique-user-id",
  "name": "User Full Name",
  "email": "user@example.com",
  "createdAt": "2024-01-01T12:00:00Z"
}
```

**Note:** Password hashes and salts are never included in responses.

### Error Codes

| Code | HTTP Status | Description |
|------|-------------|-------------|
| `EMAIL_TAKEN` | 409 | Email already registered (case-insensitive) |
| `WEAK_PASSWORD` | 400 | Password less than 6 characters |
| `INVALID_EMAIL` | 400 | Email format is invalid |
| `INVALID_NAME` | 400 | Name is empty or invalid |
| `INVALID_CREDENTIALS` | 401 | Email not found or password incorrect |
| `NO_TOKEN` | 401 | Authorization header missing |
| `BAD_TOKEN` | 401 | Token format invalid or corrupted |
| `TOKEN_EXPIRED` | 401 | Token has expired (7-day validity) |
| `TOKEN_REVOKED` | 401 | Token was revoked (user logged out) |

## Security Implementation

### Password Security

- **Algorithm**: scrypt with 16-byte random salt per user
- **Comparison**: Constant-time comparison to prevent timing attacks
- **Storage**: Hashed only, plain-text passwords never stored or logged

### Token Security

- **Format**: HS256 JWT (HMAC SHA-256)
- **Validity**: 7 days from creation
- **Signing**: Uses `JWT_SECRET` from environment variables
- **Logout**: Tokens added to in-memory deny-list until expiration (revoked on server restart; app deletes local copy)

### Data Persistence

- **Local Storage**: `users.json` written via atomic operations (temp file → rename)
- **Crash Safety**: Partial writes never corrupt data
- **Development Only**: Not recommended for production without hardening

### Network Security

- **CORS**: Open to all origins (development-focused)
- **Rate Limiting**: Not implemented (local development server)
- **HTTP**: Plain HTTP allowed for development; must use HTTPS in production

## Connecting from Mobile/Emulator

By default, `localhost` refers to the device itself. To connect from a phone or emulator:

1. Find your computer's LAN IP address (e.g., `192.168.1.20`)
2. Set `EXPO_PUBLIC_API_URL` in the app's `.env`:
   ```
   EXPO_PUBLIC_API_URL=http://192.168.1.20:4000
   ```
3. For Android Emulator, use: `http://10.0.2.2:4000`
4. Restart Expo to apply changes

**Android Note**: By default, Android blocks plain HTTP. The `app.json` configuration includes `expo-build-properties → android.usesCleartextTraffic: true` for development. **Remove this setting before production deployment.**

## Directory Structure

```
server/
├── src/                    # Source code
├── data/
│   └── users.json         # Local user storage (git-ignored)
├── .env                    # Environment variables (git-ignored)
├── .env.example           # Template for environment variables
├── package.json           # Dependencies and scripts
└── README.md              # This file
```

## Environment Variables

| Variable | Required | Description | Default |
|----------|----------|-------------|---------|
| `JWT_SECRET` | Yes | Secret key for JWT signing | Auto-generated on first run |
| `PORT` | No | Server port | 4000 |
| `NODE_ENV` | No | Environment mode | development |

## Development Workflow

### Starting Fresh

```bash
# Remove old data
rm server/data/users.json
rm server/.env

# Restart server - recreates with fresh demo account
npm start
```

### Testing API

Use curl, Postman, or similar tools:

```bash
# Sign up
curl -X POST http://localhost:4000/auth/signup \
  -H "Content-Type: application/json" \
  -d '{"name":"John Doe","email":"john@example.com","password":"secret123"}'

# Login
curl -X POST http://localhost:4000/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"john@example.com","password":"secret123"}'

# Get current user
curl -X GET http://localhost:4000/auth/me \
  -H "Authorization: Bearer <token>"
```

## Extending the Server

### Production Database

To use Supabase or PostgreSQL in production:

1. Create a database connection module in `src/db/`
2. Replace the `data/users.json` file storage with database queries
3. Add connection pooling and prepared statements
4. Implement proper error handling and logging
5. Set up environment variables for database credentials

### Additional Endpoints

Add routes in `src/routes/` for:
- Cow management
- Herd management
- Data analytics
- Real-time notifications (WebSocket)

## Troubleshooting

### "Cannot find module" errors

```bash
npm install
npm start
```

### Port already in use

```bash
# Change PORT in .env or:
PORT=5000 npm start
```

### Token validation fails

- Check `JWT_SECRET` is consistent across server restarts
- Verify token hasn't expired (7-day validity)
- Ensure token is passed in `Authorization: Bearer <token>` header

## Future Enhancements

- [ ] Database persistence (Supabase/PostgreSQL)
- [ ] Rate limiting and request throttling
- [ ] Comprehensive logging and monitoring
- [ ] WebSocket support for real-time updates
- [ ] Email verification for sign-ups
- [ ] Password reset flow
- [ ] OAuth integration (Google, Apple)
- [ ] API key management for third-party services
- [ ] Webhook support for external integrations

## License

Same as the main Smart Cow Monitoring App project.
