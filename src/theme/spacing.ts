// 4-pt spacing scale. Screens use a 16px side gutter; cards use 16–20px padding.
export const spacing = {
  xxs: 2,
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 24,
  xxxl: 32,
} as const;

export const layout = {
  screenGutter: spacing.lg,
  cardPadding: spacing.lg,
  maxContentWidth: 560, // designs are a single phone-width column, centred on web
} as const;
