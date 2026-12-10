import { StyleSheet, Text, View } from 'react-native';

import { monogramTones } from '../../theme';

interface MonogramProps {
  name: string;
  /** Stable seed for the tone (falls back to the name). */
  seed?: string;
  /** A saved tone background; the stored staff color is reused when it is one. */
  color?: string | null;
  size?: number;
  /** 'onDark' draws the letter on a charcoal pill. */
  variant?: 'solid' | 'onDark';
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
 * A letter in ink on paper — the app's only avatar.
 * Emoji stay in the data model but never on screen.
 */
export function Monogram({ name, seed, color, size = 40, variant = 'solid' }: MonogramProps) {
  const savedTone = color ? monogramTones.find((tone) => tone.background.toLowerCase() === color.toLowerCase()) : undefined;
  const tone = savedTone ?? toneFor(seed ?? name);

  const background = variant === 'onDark' ? 'rgba(255,255,255,0.16)' : tone.background;
  const ink = variant === 'onDark' ? '#FFFFFF' : tone.ink;

  return (
    <View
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
