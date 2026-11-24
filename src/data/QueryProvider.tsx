// TanStack Query setup with an on-device copy of the last successful data, so the app opens with the
// last known data when the network is off.
import AsyncStorage from '@react-native-async-storage/async-storage';
import { createAsyncStoragePersister } from '@tanstack/query-async-storage-persister';
import { focusManager, onlineManager, QueryClient, QueryClientProvider, useQueryClient, type Query } from '@tanstack/react-query';
import { PersistQueryClientProvider } from '@tanstack/react-query-persist-client';
import { useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from 'react';
import { AppState, Platform } from 'react-native';

import { useSession } from '@/auth/SessionProvider';
import { isNetworkError } from '@/lib/errors';

const DAY = 24 * 60 * 60 * 1000;
/** Saved data older than this is dropped on start. */
const MAX_AGE = 7 * DAY;
/** Bump when the shape of cached data changes, to discard old saved caches. */
const CACHE_VERSION = 'v1';

function makeQueryClient() {
  return new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 5 * 60_000, // daily data changes slowly
        gcTime: MAX_AGE, // keep data (for screens not open right now) as long as it may be saved
        // 'always': actually try the request even when the device says it's offline, so a dead
        // network surfaces as an error instead of a query paused in "loading" forever.
        networkMode: 'always',
        retry: 1,
        retryDelay: 1000,
      },
    },
  });
}

// Created only in the browser/app: never during server rendering (no storage there).
const persister =
  typeof window !== 'undefined'
    ? createAsyncStoragePersister({ storage: AsyncStorage, key: 'cowpulse.queryCache', throttleTime: 1000 })
    : null;

/** Provides the query client, restores saved data on start and saves new data as it arrives. */
export function QueryProvider({ children }: { children: ReactNode }) {
  const [client] = useState(makeQueryClient);

  useEffect(() => {
    if (Platform.OS === 'web') return; // the browser's focus events are handled by TanStack Query
    const sub = AppState.addEventListener('change', (s) => focusManager.setFocused(s === 'active'));
    return () => sub.remove();
  }, []);

  if (!persister) return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
  return (
    <PersistQueryClientProvider
      client={client}
      persistOptions={{
        persister,
        maxAge: MAX_AGE,
        buster: CACHE_VERSION,
        dehydrateOptions: {
          // Save every query that has data — including one whose latest refresh failed (offline),
          // so a second offline start still has it. Queries that never loaded are skipped.
          shouldDehydrateQuery: (q) => q.state.data !== undefined,
        },
      }}>
      <ClearCacheOnLogout />
      {children}
    </PersistQueryClientProvider>
  );
}

/** Logging out removes the saved data from memory and from the device. */
function ClearCacheOnLogout() {
  const { status } = useSession();
  const client = useQueryClient();
  const prev = useRef(status);
  useEffect(() => {
    if (prev.current === 'signedIn' && status === 'signedOut') {
      client.clear();
      void persister?.removeClient();
    }
    prev.current = status;
  }, [status, client]);
  return null;
}

// ---------- connectivity (for the offline indicator) ----------


export type Connectivity = {
  /** Some screen is showing saved data because its latest refresh failed. */
  showingSaved: boolean;
  /** That failure (or the device) says there is no network. */
  offline: boolean;
  /** When the oldest data on screen was fetched (ms). */
  savedAt: number | null;
};

const ONLINE: Connectivity = { showingSaved: false, offline: false, savedAt: null };

const oldest = (qs: Query[]) => (qs.length ? Math.min(...qs.map((q) => q.state.dataUpdatedAt)) : null);

function compute(queries: Query[]): Connectivity {
  const shown = queries.filter((q) => q.getObserversCount() > 0 && q.state.data !== undefined);
  const stale = shown.filter((q) => q.state.status === 'error');
  const deviceOffline = !onlineManager.isOnline();
  return {
    showingSaved: stale.length > 0,
    offline: deviceOffline || stale.some((q) => isNetworkError(q.state.error)),
    savedAt: oldest(stale.length ? stale : shown),
  };
}

// Last summary per client, so the snapshot keeps its identity until something actually changes.
const lastByClient = new WeakMap<QueryClient, Connectivity>();

function snapshot(client: QueryClient): Connectivity {
  const next = compute(client.getQueryCache().getAll());
  const prev = lastByClient.get(client) ?? ONLINE;
  if (prev.showingSaved === next.showingSaved && prev.offline === next.offline && prev.savedAt === next.savedAt) return prev;
  lastByClient.set(client, next);
  return next;
}

/** Live connectivity derived from the query cache: re-renders only when the summary changes. */
export function useConnectivity(): Connectivity {
  const client = useQueryClient();
  return useSyncExternalStore(
    (onChange) => {
      const a = client.getQueryCache().subscribe(onChange);
      const b = onlineManager.subscribe(onChange);
      return () => {
        a();
        b();
      };
    },
    () => snapshot(client),
    () => ONLINE, // server render: assume online
  );
}
