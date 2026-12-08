// "Pasture" palette: earthy, flat colours for a livestock / farm app.
//   - Pasture green: growth, healthy herd (primary)
//   - Forest night:  deep green-charcoal for the tab bar, headings and dark pills
//   - Oat / linen:   warm neutral background, like hay and paper
//   - Hay amber, brick red, heather plum: status hues that stay readable outdoors
// No gradients: every surface is a single flat colour.

export const palette = {
  // brand
  pasture700: '#3A5A2A', // pressed / dark variant
  pasture600: '#4A7035', // primary buttons, chart lines
  pasture200: '#C9DDB4', // selected tab pill (on the dark bar)
  pasture100: '#E3ECD6', // soft green backgrounds
  forest: '#1D2620', // near-black green: tab bar, active pills, headings
  forest800: '#2A352D', // slightly lighter forest for pressed states on dark

  // neutrals (warm, slightly yellow like straw)
  white: '#FFFFFF',
  oat: '#F3F0E8', // app background
  linen: '#FAF8F3', // muted surfaces inside cards
  stone900: '#22251F',
  stone600: '#5C6055',
  stone500: '#6F7368',
  stone400: '#A4A79B',
  stone200: '#E2DED3',
  stone100: '#ECE9E1',

  // status hues
  brick600: '#B4402F',
  brick700: '#8F3124',
  brick100: '#F6DDD7',
  brick50: '#FBF0ED',
  hay500: '#D0901E',
  hay700: '#8A5D0F',
  hay100: '#F5E6C4',
  hay50: '#FBF5E6',
  heather500: '#8C4A80',
  heather700: '#6B3462',
  heather100: '#EEDDEB',
  heather50: '#F8F0F6',
  slate700: '#35506E',
  slate100: '#DDE5EE',
} as const;

export const colors = {
  primary: palette.pasture600,
  primaryDark: palette.pasture700,
  primarySoft: palette.pasture100,
  onPrimary: palette.white,
  ink: palette.forest,
  onInk: palette.white,

  background: palette.oat,
  surface: palette.white,
  surfaceMuted: palette.linen,
  border: palette.stone200,
  divider: palette.stone100,

  text: palette.stone900,
  textSecondary: palette.stone600,
  textMuted: palette.stone500,
  textDisabled: palette.stone400,

  danger: palette.brick600,
  dangerSoft: palette.brick50,
  scrim: 'rgba(29, 38, 32, 0.45)', // dialog backdrop (forest at 45%)
  /** Translucent green band marking a sensor's normal range on charts. */
  normalBand: 'rgba(74, 112, 53, 0.16)',
  info: palette.slate700,
  infoSoft: palette.slate100,

  // bottom tab bar (dark mode bar on every screen)
  tabBar: palette.forest,
  tabActive: palette.pasture200, // selected pill
  tabOnActive: palette.forest, // icon + label inside the selected pill
  tabInactive: '#9AA596', // unselected icons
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
  normal: { solid: palette.pasture600, text: palette.pasture700, soft: palette.pasture100, tint: palette.white, border: '#CFDDC0' },
  estrus: { solid: palette.heather500, text: palette.heather700, soft: palette.heather100, tint: palette.heather50, border: '#DDBFD7' },
  health: { solid: palette.brick600, text: palette.brick700, soft: palette.brick100, tint: palette.brick50, border: '#EBBDB3' },
  monitor: { solid: palette.hay500, text: palette.hay700, soft: palette.hay100, tint: palette.hay50, border: '#EBD39C' },
  unknown: { solid: palette.stone500, text: palette.stone600, soft: palette.stone100, tint: palette.white, border: palette.stone200 },
};
