import type { ViewStyle } from 'react-native';

// `boxShadow` works on web and on native (new architecture).
export const shadows = {
  none: {},
  card: { boxShadow: '0px 2px 10px rgba(22, 32, 26, 0.06)' }, // white cards on the gradient
  raised: { boxShadow: '0px 8px 24px rgba(22, 32, 26, 0.12)' }, // tab bar, FAB, dialogs
} as const satisfies Record<string, ViewStyle>;
