import { Ionicons } from '@expo/vector-icons';
import * as Clipboard from 'expo-clipboard';
import { useEffect, useState } from 'react';
import { Alert, Linking, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import type { PhoneAction, SearchSource } from '../../store/types';
import { colors, radius, spacing } from '../../theme';

async function openUrl(url: string): Promise<void> {
  try {
    await Linking.openURL(url);
  } catch {
    Alert.alert('열 수 없습니다', '이 기기에서 해당 앱이나 링크를 열지 못했습니다.');
  }
}

export function CopyButton({ text }: { text: string }) {
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(false), 1600);
    return () => clearTimeout(timer);
  }, [copied]);

  return (
    <Pressable
      accessibilityLabel="답변 복사"
      onPress={() => {
        void Clipboard.setStringAsync(text).then(() => setCopied(true));
      }}
      style={({ pressed }) => [styles.copyButton, pressed && styles.pressed]}
    >
      <Ionicons
        name={copied ? 'checkmark' : 'copy-outline'}
        size={12}
        color={copied ? colors.success : colors.textMuted}
      />
      <Text style={[styles.copyLabel, copied && styles.copyLabelDone]}>
        {copied ? '복사됨' : '복사'}
      </Text>
    </Pressable>
  );
}

export function SourceChips({ sources }: { sources: SearchSource[] }) {
  if (sources.length === 0) {
    return (
      <View style={styles.sourceRow}>
        <View style={[styles.sourceChip, styles.sourceChipMuted]}>
          <Ionicons name="cloud-offline-outline" size={11} color={colors.warning} />
          <Text style={[styles.sourceLabel, styles.sourceLabelMuted]} numberOfLines={1}>
            실시간 서치 근거 없음 · 추정 안 함
          </Text>
        </View>
      </View>
    );
  }

  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={styles.sourceRow}
    >
      <View style={styles.sourceBadge}>
        <Ionicons name="search" size={10} color={colors.accent} />
        <Text style={styles.sourceBadgeText}>서치 근거 {sources.length}</Text>
      </View>
      {sources.slice(0, 4).map((source) => (
        <Pressable
          key={source.url}
          onPress={() => void openUrl(source.url)}
          style={({ pressed }) => [styles.sourceChip, pressed && styles.pressed]}
        >
          <Text style={styles.sourceLabel} numberOfLines={1}>
            {source.source} · {source.title.slice(0, 22)}
          </Text>
          <Ionicons name="open-outline" size={10} color={colors.accent} />
        </Pressable>
      ))}
    </ScrollView>
  );
}

const ACTION_ICONS: Record<PhoneAction['kind'], keyof typeof Ionicons.glyphMap> = {
  calendar: 'calendar-outline',
  sms: 'chatbubble-outline',
  call: 'call-outline',
  search: 'search-outline',
  url: 'link-outline',
};

export function ActionBar({ actions }: { actions: PhoneAction[] }) {
  if (actions.length === 0) return null;
  return (
    <View style={styles.actionRow}>
      {actions.map((action) => (
        <Pressable
          key={`${action.kind}-${action.url}`}
          onPress={() => void openUrl(action.url)}
          style={({ pressed }) => [styles.actionButton, pressed && styles.actionPressed]}
        >
          <Ionicons name={ACTION_ICONS[action.kind]} size={13} color={colors.onAccent} />
          <Text style={styles.actionLabel} numberOfLines={1}>
            {action.label.replace(/^[^\s]+\s/, '')}
          </Text>
        </Pressable>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  copyButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: radius.pill,
    backgroundColor: colors.surfaceMuted,
    alignSelf: 'flex-start',
  },
  copyLabel: {
    fontSize: 10,
    fontWeight: '700',
    color: colors.textMuted,
  },
  copyLabelDone: {
    color: colors.success,
  },
  sourceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingTop: 2,
  },
  sourceBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
  },
  sourceBadgeText: {
    fontSize: 10,
    fontWeight: '800',
    color: colors.accent,
  },
  sourceChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: radius.pill,
    backgroundColor: colors.accentSoft,
    maxWidth: 190,
  },
  sourceChipMuted: {
    backgroundColor: colors.warningSoft,
  },
  sourceLabel: {
    fontSize: 10,
    fontWeight: '600',
    color: colors.accent,
  },
  sourceLabelMuted: {
    color: colors.warning,
  },
  actionRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: 2,
  },
  actionButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: radius.pill,
    backgroundColor: colors.accent,
  },
  actionPressed: {
    backgroundColor: colors.accentPressed,
  },
  actionLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.onAccent,
  },
  pressed: {
    opacity: 0.8,
  },
});
