import { StyleSheet, Text, View } from 'react-native';

import type { ChatMessage, PhoneAction, Staff } from '../../store/types';
import { colors, radius, spacing } from '../../theme';
import { ActionBar, CopyButton, SourceChips } from './MessageExtras';
import { Monogram } from './Monogram';

interface ChatBubbleProps {
  message: ChatMessage;
  staff?: Staff[];
  showStaffName: boolean;
  onOpenAction?: (action: PhoneAction) => void;
}

export function ChatBubble({ message, staff, showStaffName, onOpenAction }: ChatBubbleProps) {
  const isUser = message.role === 'user';

  if (isUser) {
    return (
      <View testID="chat-bubble-user" style={[styles.row, styles.rowUser]}>
        <View style={[styles.bubble, styles.userBubble]}>
          <Text style={styles.userText}>{message.content}</Text>
        </View>
      </View>
    );
  }

  const author = staff?.find((member) => member.id === message.staffId) ?? null;

  return (
    <View testID="chat-bubble-assistant" style={[styles.row, styles.rowAssistant]}>
      <View style={styles.assistantWrap}>
        {showStaffName && message.staffName ? (
          <View style={styles.staffLine}>
            <Monogram
              name={message.staffName}
              seed={message.staffId ?? message.staffName}
              color={author?.color}
              size={18}
            />
            <Text style={styles.staffName}>{message.staffName}</Text>
            {author?.role ? <Text style={styles.staffRole}>{author.role}</Text> : null}
          </View>
        ) : null}
        <View style={[styles.bubble, styles.assistantBubble]}>
          <Text style={styles.assistantText}>{message.content}</Text>

          <SourceChips sources={message.sources} />
          <ActionBar actions={message.actions} onOpenAction={onOpenAction} />

          <View style={styles.footer}>
            <CopyButton text={message.content} />
          </View>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    paddingHorizontal: spacing.xl,
    marginBottom: spacing.md,
    flexDirection: 'row',
  },
  rowUser: { justifyContent: 'flex-end' },
  rowAssistant: { justifyContent: 'flex-start' },
  assistantWrap: { maxWidth: '96%', gap: 6 },
  staffLine: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingLeft: 2 },
  staffName: {
    fontSize: 11.5,
    fontWeight: '600',
    letterSpacing: 0.2,
    color: colors.text,
  },
  staffRole: {
    fontSize: 10.5,
    letterSpacing: 0.1,
    color: colors.textFaint,
  },
  bubble: {
    borderRadius: radius.lg,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md + 2,
    gap: 8,
  },
  userBubble: {
    maxWidth: '82%',
    backgroundColor: colors.bubbleUser,
    borderBottomRightRadius: 5,
    paddingVertical: spacing.sm + 4,
  },
  assistantBubble: {
    backgroundColor: colors.bubbleAi,
    borderBottomLeftRadius: 5,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
  },
  userText: {
    fontSize: 14,
    lineHeight: 21,
    letterSpacing: -0.1,
    color: colors.bubbleUserText,
  },
  assistantText: {
    fontSize: 13.5,
    lineHeight: 21,
    letterSpacing: -0.1,
    color: colors.bubbleAiText,
  },
  footer: { flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-start' },
});
