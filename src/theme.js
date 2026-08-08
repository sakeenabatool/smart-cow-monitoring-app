export const colors = {
  primary: '#2E7D32',
  primaryDark: '#1B5E20',
  background: '#F6FBF6',
  surface: '#FFFFFF',
  border: '#DCE7DC',
  text: '#1A1F1A',
  textMuted: '#6B7A6B',
  placeholder: '#9AA79A',
  error: '#D64545',
  disabled: '#A9C4AA',
  link: '#2E7D32',
  // Dashboard accent palette (Smart Cow Monitoring home screen)
  accent: '#4CAF50',
  accentDark: '#388E3C',
  accentSoft: '#E8F5E9',
  warning: '#FB8C00',
  warningSoft: '#FFF3E0',
  danger: '#EF5350',
  dangerSoft: '#FDECEA',
  info: '#42A5F5',
  infoSoft: '#E3F2FD',
  track: '#EDF3ED',
  white: '#FFFFFF',
  // Sensor chart series (validated for CVD-safe adjacency — see dataviz palette check)
  chartPrimary: '#FB8C00',
  chartSecondary: '#42A5F5',
  chartTertiary: '#2E9E5B',
  chartQuaternary: '#7E57C2',
  chartGrid: '#E1E0D9',
};

export const spacing = {
  xs: 4,
  sm: 8,
  md: 16,
  lg: 24,
  xl: 32,
};

export const radius = {
  field: 14,
  button: 14,
  card: 20,
  pill: 16,
  round: 999,
};

export const shadow = {
  card: {
    shadowColor: '#0F1F13',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.06,
    shadowRadius: 12,
    elevation: 3,
  },
  soft: {
    shadowColor: '#0F1F13',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 6,
    elevation: 2,
  },
};

export const typography = {
  title: { fontSize: 28, fontWeight: '700', color: colors.text },
  subtitle: { fontSize: 15, color: colors.textMuted },
  label: { fontSize: 14, fontWeight: '600', color: colors.text },
  error: { fontSize: 12, color: colors.error },
  button: { fontSize: 16, fontWeight: '700', color: '#FFFFFF' },
  link: { fontSize: 14, fontWeight: '700', color: colors.link },
  // Dashboard typography
  greeting: { fontSize: 20, fontWeight: '700', color: colors.text },
  farmName: { fontSize: 13, fontWeight: '500', color: colors.textMuted },
  sectionTitle: { fontSize: 17, fontWeight: '700', color: colors.text },
  sectionLink: { fontSize: 13, fontWeight: '600', color: colors.accentDark },
  cardValue: { fontSize: 22, fontWeight: '800', color: colors.text },
  cardLabel: { fontSize: 12.5, fontWeight: '500', color: colors.textMuted },
};
