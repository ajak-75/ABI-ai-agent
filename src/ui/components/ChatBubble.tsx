import { StyleSheet, Text, View } from 'react-native';

import type { ChatMessage } from '../../store/types';
import { colors, radius, spacing } from '../../theme';
import { ActionBar, CopyButton, SourceChips } from './MessageExtras';

interface ChatBubbleProps {
  message: ChatMessage;
  showStaffName: boolean;
}

export function ChatBubble({ message, showStaffName }: ChatBubbleProps) {
  const isUser = message.role === 'user';

  if (isUser) {
    return (
      <View style={[styles.row, styles.rowUser]}>
        <View style={[styles.bubble, styles.userBubble]}>
          <Text style={styles.userText}>{message.content}</Text>
        </View>
      </View>
    );
  }

  return (
    <View style={[styles.row, styles.rowAssistant]}>
      <View style={styles.assistantWrap}>
        {showStaffName && message.staffName ? (
          <View style={styles.staffLine}>
            <Text style={styles.staffEmoji}>{message.staffEmoji ?? '🧑‍💼'}</Text>
            <Text style={styles.staffName}>{message.staffName}</Text>
          </View>
        ) : null}
        <View style={[styles.bubble, styles.assistantBubble]}>
          <Text style={styles.assistantText}>{message.content}</Text>

          <View style={styles.footer}>
            <CopyButton text={message.content} />
          </View>

          <SourceChips sources={message.sources} />
          <ActionBar actions={message.actions} />
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    paddingHorizontal: spacing.lg,
    marginBottom: spacing.md,
    flexDirection: 'row',
  },
  rowUser: { justifyContent: 'flex-end' },
  rowAssistant: { justifyContent: 'flex-start' },
  assistantWrap: { maxWidth: '94%', gap: 4 },
  staffLine: { flexDirection: 'row', alignItems: 'center', gap: 5, paddingLeft: 2 },
  staffEmoji: { fontSize: 13 },
  staffName: { fontSize: 12, fontWeight: '800', color: colors.text },
  bubble: {
    borderRadius: radius.lg,
    paddingHorizontal: spacing.md + 2,
    paddingVertical: spacing.sm + 4,
    gap: 6,
  },
  userBubble: {
    maxWidth: '82%',
    backgroundColor: colors.bubbleUser,
    borderBottomRightRadius: radius.sm,
  },
  assistantBubble: {
    backgroundColor: colors.bubbleAi,
    borderBottomLeftRadius: radius.sm,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
  },
  userText: { fontSize: 14.5, lineHeight: 21, color: colors.bubbleUserText },
  assistantText: { fontSize: 13.5, lineHeight: 20.5, color: colors.bubbleAiText },
  footer: { flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-end' },
});
