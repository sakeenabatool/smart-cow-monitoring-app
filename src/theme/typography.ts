import type { TextStyle } from 'react-native';

// The mockups use a rounded geometric sans; we use the system font with matching
// sizes/weights until a brand font is added.
export const fontWeights = {
  regular: '400',
  medium: '500',
  semibold: '600',
  bold: '700',
  heavy: '800',
} as const satisfies Record<string, TextStyle['fontWeight']>;

export const typography = {
  display: { fontSize: 34, lineHeight: 40, fontWeight: fontWeights.heavy, letterSpacing: -0.5 }, // screen titles
  stat: { fontSize: 30, lineHeight: 34, fontWeight: fontWeights.bold, letterSpacing: -0.5 }, // big numbers
  title: { fontSize: 22, lineHeight: 28, fontWeight: fontWeights.bold }, // section headers
  cardTitle: { fontSize: 18, lineHeight: 24, fontWeight: fontWeights.bold },
  body: { fontSize: 15, lineHeight: 21, fontWeight: fontWeights.regular },
  bodyStrong: { fontSize: 15, lineHeight: 21, fontWeight: fontWeights.semibold },
  label: { fontSize: 13, lineHeight: 18, fontWeight: fontWeights.medium },
  value: { fontSize: 16, lineHeight: 20, fontWeight: fontWeights.bold }, // small metric values
  caption: { fontSize: 12, lineHeight: 16, fontWeight: fontWeights.regular },
  badge: { fontSize: 13, lineHeight: 16, fontWeight: fontWeights.semibold },
} as const satisfies Record<string, TextStyle>;
