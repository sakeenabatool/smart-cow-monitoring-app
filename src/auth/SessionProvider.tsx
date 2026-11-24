// Session state for the whole app: restores the saved token on start, exposes login/signup/logout.
import { createContext, use, useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';

import * as api from './api';
import { AuthError, type User } from './api';
import { clearSession, getSavedUser, getToken, setSavedUser, setToken } from './storage';

export type SessionStatus =
  | 'loading' // checking the saved token
  | 'signedIn'
  | 'signedOut'
  | 'unreachable'; // a token is saved, the server can't be reached, and no saved profile exists

type Session = {
  status: SessionStatus;
  user: User | null;
  /** Signed in from the saved session because the auth server couldn't be reached. */
  offline: boolean;
  /** Error from restoring the session (only for 'unreachable'). */
  restoreError: string | null;
  login: (email: string, password: string) => Promise<void>;
  signup: (name: string, email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  /** Try restoring the saved session again (after 'unreachable'). */
  retry: () => void;
};

const SessionContext = createContext<Session | null>(null);

/** The saved public profile, or null if missing/corrupt. */
function parseUser(json: string | null): User | null {
  if (!json) return null;
  try {
    const u = JSON.parse(json) as Partial<User>;
    return typeof u?.id === 'string' && typeof u.email === 'string' && typeof u.name === 'string' ? (u as User) : null;
  } catch {
    return null;
  }
}

export function useSession() {
  const s = use(SessionContext);
  if (!s) throw new Error('useSession must be used inside <SessionProvider>');
  return s;
}

export function SessionProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<SessionStatus>('loading');
  const [user, setUser] = useState<User | null>(null);
  const [token, setTok] = useState<string | null>(null);
  const [restoreError, setRestoreError] = useState<string | null>(null);
  const [offline, setOffline] = useState(false);
  const [attempt, setAttempt] = useState(0);

  // Restore on start (and on retry). Runs only in the browser/app, never during server rendering.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const saved = await getToken();
      if (cancelled) return;
      if (!saved) {
        setStatus('signedOut');
        return;
      }
      try {
        const u = await api.me(saved);
        if (cancelled) return;
        await setSavedUser(JSON.stringify(u));
        setTok(saved);
        setUser(u);
        setOffline(false);
        setStatus('signedIn');
      } catch (e) {
        if (cancelled) return;
        if (e instanceof AuthError && e.code === 'NETWORK') {
          // Offline: keep the token and open the app with the saved profile (and saved data).
          const cached = parseUser(await getSavedUser());
          if (cancelled) return;
          if (cached) {
            setTok(saved);
            setUser(cached);
            setOffline(true);
            setStatus('signedIn');
          } else {
            setRestoreError(e.message);
            setStatus('unreachable');
          }
        } else {
          await clearSession(); // expired, revoked or unknown token
          setStatus('signedOut');
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [attempt]);

  const accept = useCallback(async ({ token: t, user: u }: api.AuthResult) => {
    await setToken(t);
    await setSavedUser(JSON.stringify(u));
    setTok(t);
    setUser(u);
    setOffline(false);
    setRestoreError(null);
    setStatus('signedIn');
  }, []);

  const login = useCallback(async (email: string, password: string) => accept(await api.login(email, password)), [accept]);
  const signup = useCallback(
    async (name: string, email: string, password: string) => accept(await api.signup(name, email, password)),
    [accept],
  );

  const logout = useCallback(async () => {
    const t = token ?? (await getToken());
    if (t) await api.logout(t).catch(() => {}); // best effort: the local token is removed either way
    await clearSession();
    setTok(null);
    setUser(null);
    setOffline(false);
    setRestoreError(null);
    setStatus('signedOut');
  }, [token]);

  const retry = useCallback(() => {
    setStatus('loading');
    setAttempt((n) => n + 1);
  }, []);

  const value = useMemo(
    () => ({ status, user, offline, restoreError, login, signup, logout, retry }),
    [status, user, offline, restoreError, login, signup, logout, retry],
  );
  return <SessionContext value={value}>{children}</SessionContext>;
}
