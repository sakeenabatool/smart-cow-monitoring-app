// Colour tokens sampled from ./design (01-home … 07-add-cow).

export const palette = {
  // brand
  green700: '#1F6B3B',
  green600: '#2E7D4F', // primary buttons, active tab, chart lines
  green100: '#E3F5E8',
  green50: '#F1FAF3',
  ink: '#16201A', // near-black green: tab bar, active pills, headings

  // neutrals
  white: '#FFFFFF',
  gray900: '#1C2321',
  gray600: '#5F6B66',
  gray500: '#7C8783',
  gray400: '#A3ACA8',
  gray200: '#E4E7E5',
  gray100: '#EEF0F3',
  gray50: '#F6F7F6',

  // status hues
  red600: '#D92D20',
  red700: '#B42318',
  red100: '#FDE7E5',
  red50: '#FEF3F2',
  amber500: '#F59E0B',
  amber700: '#B45309',
  amber100: '#FDF0C9',
  amber50: '#FFFAEB',
  pink500: '#E0458B',
  pink700: '#A3195B',
  pink100: '#FCE4F0',
  pink50: '#FDF2F8',
  blue700: '#1E3A8A',
  blue100: '#E3ECFD',
  blue50: '#F0F5FF',

  // background gradient (top → bottom)
  cream: '#FDF0D5',
  mint: '#DFF0E3',
} as const;

export const colors = {
  primary: palette.green600,
  primaryDark: palette.green700,
  primarySoft: palette.green100,
  onPrimary: palette.white,
  ink: palette.ink,
  onInk: palette.white,

  background: '#F7F3E6', // flat fallback between cream and mint
  backgroundGradient: [palette.cream, palette.mint] as const,
  surface: palette.white,
  surfaceMuted: palette.gray50,
  border: palette.gray200,
  divider: palette.gray100,

  text: palette.gray900,
  textSecondary: palette.gray600,
  textMuted: palette.gray500,
  textDisabled: palette.gray400,

  danger: palette.red600,
  dangerSoft: palette.red50,
  scrim: 'rgba(22, 32, 26, 0.45)', // dialog backdrop (ink at 45%)
  /** Translucent green band marking a sensor's normal range on charts. */
  normalBand: 'rgba(46, 125, 79, 0.16)',
  info: palette.blue700,
  infoSoft: palette.blue100,
} as const;

/** One entry per model class, plus "unknown" (no data for the day). */
export type StatusKey = 'normal' | 'estrus' | 'health' | 'monitor' | 'unknown';

export type StatusColors = {
  solid: string; // icons, dots, chart marks
  text: string; // text on the soft background
  soft: string; // badge background
  tint: string; // card background tint
  border: string; // card border
};

export const statusColors: Record<StatusKey, StatusColors> = {
  normal: { solid: palette.green600, text: palette.green700, soft: palette.green100, tint: palette.white, border: '#CDEBD6' },
  estrus: { solid: palette.pink500, text: palette.pink700, soft: palette.pink100, tint: palette.pink50, border: '#F5B9D5' },
  health: { solid: palette.red600, text: palette.red700, soft: palette.red100, tint: palette.red50, border: '#F6BDB8' },
  monitor: { solid: palette.amber500, text: palette.amber700, soft: palette.amber100, tint: palette.amber50, border: '#F7DE8E' },
  unknown: { solid: palette.gray500, text: palette.gray600, soft: palette.gray100, tint: palette.white, border: palette.gray200 },
};
