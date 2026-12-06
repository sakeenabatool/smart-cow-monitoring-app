import { useSyncExternalStore } from 'react';
import { useColorScheme as useRNColorScheme } from 'react-native';

const noSubscribe = () => () => {};

/**
 * To support static rendering, this value needs to be re-calculated on the client side for web.
 * `hasHydrated` is false during server rendering and hydration, then true on the client — the same
 * result as setting state in an effect, without the extra cascading render.
 */
export function useColorScheme() {
  const hasHydrated = useSyncExternalStore(
    noSubscribe,
    () => true,
    () => false,
  );

  const colorScheme = useRNColorScheme();

  if (hasHydrated) {
    return colorScheme;
  }

  return 'light';
}
