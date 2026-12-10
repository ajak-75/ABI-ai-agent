import { StyleSheet, Text, View } from 'react-native';

import { LEGACY_MONOGRAM_TONES, monogramTones } from '../../theme';

interface MonogramProps {
  name: string;
  /** Stable seed for the tone (falls back to the name). */
  seed?: string;
  /** A saved tone background; the stored staff color is reused when it is one. */
  color?: string | null;
  size?: number;
  /** 'onDark' draws the letter on a charcoal pill. */
  variant?: 'solid' | 'onDark';
  testID?: string;
}

/** First visible letter of a name: Korean syllable, Latin initial, or a mark. */
export function monogramLetter(name: string): string {
  const trimmed = name.trim();
  if (!trimmed) return '·';
  return Array.from(trimmed)[0].toUpperCase();
}

function toneFor(seed: string) {
  let hash = 0;
  for (let index = 0; index < seed.length; index += 1) {
    hash = (hash * 31 + seed.charCodeAt(index)) % 100003;
  }
  return monogramTones[hash % monogramTones.length];
}

/**
 * The tone a record actually draws with: its saved colour when that colour is
 * one of the five v3 tones, the v3 tone a v3.1 deep colour maps back to, or a
 * stable tone derived from the record's id.
 */
export function monogramTone(color: string | null | undefined, seed: string) {
  const key = color?.trim().toLowerCase();
  if (key) {
    const saved = monogramTones.find((tone) => tone.background.toLowerCase() === key);
    if (saved) return saved;
    const legacyId = LEGACY_MONOGRAM_TONES[key];
    const legacy = legacyId ? monogramTones.find((tone) => tone.id === legacyId) : undefined;
    if (legacy) return legacy;
  }
  return toneFor(seed);
}

/**
 * A letter in ink on paper — the fallback avatar.
 * Emoji stay in the data model but never on screen.
 */
export function Monogram({ name, seed, color, size = 40, variant = 'solid', testID }: MonogramProps) {
  const tone = monogramTone(color, seed ?? name);

  const background = variant === 'onDark' ? 'rgba(255,255,255,0.16)' : tone.background;
  const ink = variant === 'onDark' ? '#FFFFFF' : tone.ink;

  return (
    <View
      testID={testID}
      style={[
        styles.circle,
        {
          width: size,
          height: size,
          borderRadius: size / 2,
          backgroundColor: background,
        },
      ]}
    >
      <Text
        style={[
          styles.letter,
          {
            fontSize: Math.round(size * 0.4),
            color: ink,
          },
        ]}
      >
        {monogramLetter(name)}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  circle: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  letter: {
    fontWeight: '600',
    letterSpacing: 0,
    includeFontPadding: false,
  },
});
