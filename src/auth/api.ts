// Client for the local auth server (server/). Not Supabase.
export const API_URL = (process.env.EXPO_PUBLIC_API_URL ?? 'http://localhost:4000').replace(/\/+$/, '');

const TIMEOUT_MS = 10_000;

export type User = { id: string; name: string; email: string; createdAt: string };
export type AuthResult = { token: string; user: User };

/** Error with a code the UI can switch on. `NETWORK` = the server could not be reached. */
export class AuthError extends Error {
  constructor(
    readonly code: string,
    message: string,
    readonly status?: number,
  ) {
    super(message);
    this.name = 'AuthError';
  }
}

const UNREACHABLE = `Can't reach the server at ${API_URL}. Check that it is running and that your device is on the same network.`;

async function request<T>(path: string, init: { method?: string; body?: unknown; token?: string } = {}): Promise<T> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  let res: Response;
  try {
    res = await fetch(`${API_URL}${path}`, {
      method: init.method ?? 'GET',
      headers: {
        ...(init.body !== undefined ? { 'Content-Type': 'application/json' } : {}),
        ...(init.token ? { Authorization: `Bearer ${init.token}` } : {}),
      },
      body: init.body !== undefined ? JSON.stringify(init.body) : undefined,
      signal: controller.signal,
    });
  } catch {
    throw new AuthError('NETWORK', UNREACHABLE); // offline, wrong URL, server down or timed out
  } finally {
    clearTimeout(timer);
  }

  let data: unknown = null;
  try {
    data = await res.json();
  } catch {
    // non-JSON body: handled below
  }
  if (!res.ok) {
    const body = (data ?? {}) as { error?: string; message?: string };
    throw new AuthError(body.error ?? `HTTP_${res.status}`, body.message ?? `Server error (${res.status}).`, res.status);
  }
  return data as T;
}

export const signup = (name: string, email: string, password: string) =>
  request<AuthResult>('/auth/signup', { method: 'POST', body: { name, email, password } });

export const login = (email: string, password: string) =>
  request<AuthResult>('/auth/login', { method: 'POST', body: { email, password } });

export const me = (token: string) => request<{ user: User }>('/auth/me', { token }).then((r) => r.user);

export const logout = (token: string) => request<{ ok: true }>('/auth/logout', { method: 'POST', token });
