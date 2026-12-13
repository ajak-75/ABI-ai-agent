/**
 * ABI — app theme tokens (v4.0 · Pastel Monogram Studio).
 *
 * Single source of truth for colors, spacing, radius, monogram tones and
 * typography. Editorial / Apple · Remember tone: pure white paper, warm
 * off-white blocks, one charcoal ink, hairline rules, no glow.
 *
 * v4.0 swaps the five near-identical paper tones for six pastel harmony
 * colours that are clearly distinguishable from each other while still
 * sitting together (analogous, equal-lightness pastels) — plus charcoal.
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
 * Monogram tones — v4.0 pastel harmony six.
 *
 * Six soft tokens of the same lightness (peach, sky, mint, lavender, butter,
 * charcoal). Each carries its own deep ink so the first letter stays readable;
 * charcoal is the one that flips to white.
 */
export interface MonogramTone {
  id: string;
  label: string;
  background: string;
  ink: string;
}

export const monogramTones: ReadonlyArray<MonogramTone> = [
  { id: 'peach', label: '피치 코랄', background: '#FADCD9', ink: '#5C2B29' },
  { id: 'sky', label: '스카이 블루', background: '#D6E8FA', ink: '#1E3F5E' },
  { id: 'mint', label: '세이지 민트', background: '#D5EFE3', ink: '#1B4D3E' },
  { id: 'lavender', label: '소프트 라벤더', background: '#E6DDF7', ink: '#3D2C5E' },
  { id: 'butter', label: '버터 레몬', background: '#FAF0CA', ink: '#594A1E' },
  { id: 'charcoal', label: '차콜 블랙', background: '#1A1A1A', ink: '#FFFFFF' },
];

/** The tone used when a record has no colour of its own. */
export const DEFAULT_MONOGRAM_TONE = monogramTones[0];

/**
 * Colours written by earlier versions. A staff row saved then keeps its hex,
 * so it is read back as the closest v4 pastel tone instead of a random one.
 */
export const LEGACY_MONOGRAM_TONES: Record<string, string> = {
  // v3 / v3.2 paper tones
  '#efebe3': 'peach',
  '#e9ebee': 'sky',
  '#ebefe7': 'mint',
  '#f0eaea': 'lavender',
  '#faf0ca': 'butter',
  '#1a1a1a': 'charcoal',
  // v3.1 deep tones
  '#1e3a5f': 'sky',
  '#1b5e4a': 'mint',
  '#8b2635': 'peach',
  '#b45309': 'butter',
  '#5b3765': 'lavender',
};

/** Order used when assigning a colour to a brand-new employee. */
export const STAFF_COLOR_ROTATION = monogramTones.map((tone) => tone.background);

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
  /** Small caps wordmark line: "ABI". */
  brand: { fontSize: 11, fontWeight: '600' as const, letterSpacing: 2.4, color: colors.textMuted },
  /** Onboarding display line. */
  display: { fontSize: 30, fontWeight: '600' as const, letterSpacing: -0.9, color: colors.text },
  title: { fontSize: 26, fontWeight: '600' as const, letterSpacing: -0.7, color: colors.text },
  section: { fontSize: 12.5, fontWeight: '600' as const, letterSpacing: 0.8, color: colors.text },
  body: { fontSize: 15, lineHeight: 23, color: colors.text },
  label: { fontSize: 11.5, fontWeight: '600' as const, letterSpacing: 0.5, color: colors.textMuted },
  caption: { fontSize: 11.5, color: colors.textFaint },
} as const;
