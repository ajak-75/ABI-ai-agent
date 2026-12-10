/**
 * ABI — app theme tokens (v3.1 · Minimal White Luxury).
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
 * Monogram tones — six toned-down but distinct deep colours (charcoal, navy,
 * forest, burgundy, burnt amber, plum). Saturation is pulled back for a luxury
 * feel, yet no two read as the same colour at a glance on white paper.
 * (v3.1: was four near-identical pastels.)
 */
export const monogramTones: ReadonlyArray<{ id: string; background: string; ink: string }> = [
  { id: 'charcoal', background: '#1A1A1A', ink: '#FFFFFF' },
  { id: 'navy', background: '#1E3A5F', ink: '#FFFFFF' },
  { id: 'forest', background: '#1B5E4A', ink: '#FFFFFF' },
  { id: 'burgundy', background: '#8B2635', ink: '#FFFFFF' },
  { id: 'amber', background: '#B45309', ink: '#FFFFFF' },
  { id: 'plum', background: '#5B3765', ink: '#FFFFFF' },
];

/** The tone used when a record has no colour of its own (new staff, old pastel rows). */
export const DEFAULT_MONOGRAM_TONE = monogramTones[0];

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
