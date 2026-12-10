/**
 * ABI — app theme tokens (v3.2 · Minimal White Luxury).
 *
 * Single source of truth for colors, spacing, radius, monogram tones and
 * typography. Editorial / Apple · Remember tone: pure white paper, warm
 * off-white blocks, one charcoal ink, hairline rules, no glow, no pastel.
 */

export const colors = {
  /** Pure white paper — the base of every screen. */
  background: '#FFFFFF',
  surface: '#FFFFFF',
  /** Warm off-white for filled blocks and inputs. */
  surfaceMuted: '#F7F7F5',
  surfaceSunken: '#F4F4F2',

  /** 1px hairline borders and rules. */
  border: '#EAEAE6',
  borderStrong: '#DCDCD6',
  divider: '#EFEFEB',

  text: '#111111',
  textMuted: '#71717A',
  textFaint: '#A1A1AA',

  /** The only "color" for actions: deep charcoal ink. */
  accent: '#111111',
  accentPressed: '#000000',
  accentSoft: '#F4F4F2',
  onAccent: '#FFFFFF',

  /** Restrained status points — a dot or a word, never a filled banner. */
  success: '#15803D',
  successSoft: '#F3F7F3',
  warning: '#92400E',
  warningSoft: '#FAF4EC',
  danger: '#9B2C1F',
  dangerSoft: '#FBF2F0',

  bubbleUser: '#111111',
  bubbleUserText: '#FFFFFF',
  bubbleAi: '#FFFFFF',
  bubbleAiText: '#111111',

  tabInactive: '#A1A1AA',
} as const;

/**
 * Monogram tones — the v3 palette, unchanged: four quiet paper tones (warm
 * sand, cool stone, sage gray, rose gray) and one charcoal. A letter in ink on
 * a soft circle: light tones carry dark ink, charcoal carries white.
 * v3.2 restores these five; the user asked for exactly these circles.
 */
export const monogramTones: ReadonlyArray<{ id: string; background: string; ink: string }> = [
  { id: 'sand', background: '#EFEBE3', ink: '#4A443A' },
  { id: 'stone', background: '#E9EBEE', ink: '#3F4650' },
  { id: 'sage', background: '#EBEFE7', ink: '#3E4A3C' },
  { id: 'rose', background: '#F0EAEA', ink: '#4E4141' },
  { id: 'charcoal', background: '#1A1A1A', ink: '#FFFFFF' },
];

/** The tone used when a record has no colour of its own. */
export const DEFAULT_MONOGRAM_TONE = monogramTones[0];

/**
 * Colours written by v3.1 (the six deep tones). A staff row saved then keeps
 * its hex, so it is read back as the matching v3 tone instead of a random one.
 */
export const LEGACY_MONOGRAM_TONES: Record<string, string> = {
  '#1e3a5f': 'stone',
  '#1b5e4a': 'sage',
  '#8b2635': 'rose',
  '#b45309': 'sand',
  '#5b3765': 'charcoal',
};

export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 28,
  xxxl: 40,
} as const;

export const radius = {
  sm: 10,
  md: 12,
  lg: 16,
  xl: 20,
  pill: 999,
} as const;

export const typography = {
  /** Small caps wordmark line: "ABICO". */
  brand: { fontSize: 11, fontWeight: '600' as const, letterSpacing: 2.4, color: colors.textMuted },
  /** Onboarding display line. */
  display: { fontSize: 30, fontWeight: '600' as const, letterSpacing: -0.9, color: colors.text },
  title: { fontSize: 26, fontWeight: '600' as const, letterSpacing: -0.7, color: colors.text },
  section: { fontSize: 12.5, fontWeight: '600' as const, letterSpacing: 0.8, color: colors.text },
  body: { fontSize: 15, lineHeight: 23, color: colors.text },
  label: { fontSize: 11.5, fontWeight: '600' as const, letterSpacing: 0.5, color: colors.textMuted },
  caption: { fontSize: 11.5, color: colors.textFaint },
} as const;
