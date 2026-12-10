import { StyleSheet, Text, View } from 'react-native';

import type { ChatMessage, Staff } from '../../store/types';
import { colors, radius, spacing } from '../../theme';
import { ActionBar, CopyButton, SourceChips } from './MessageExtras';
import { Monogram } from './Monogram';
import { StaffAvatar } from './StaffAvatar';

interface ChatBubbleProps {
  message: ChatMessage;
  staff?: Staff[];
  showStaffName: boolean;
}

export function ChatBubble({ message, staff, showStaffName }: ChatBubbleProps) {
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

  const author = staff?.find((member) => member.id === message.staffId) ?? null;
  const hasPhoto = Boolean(author?.avatarUri);

  return (
    <View style={[styles.row, styles.rowAssistant]}>
      <View style={styles.assistantRow}>
        {/* With a photo the name belongs under the portrait, not beside it. */}
        {showStaffName && message.staffName && hasPhoto && author ? (
          <View style={styles.avatarColumn}>
            <StaffAvatar staff={author} size={32} photoTestID="chat-avatar-photo" />
            <Text testID="chat-photo-name" style={styles.avatarName} numberOfLines={1}>
              {message.staffName}
            </Text>
          </View>
        ) : null}

        <View style={styles.assistantWrap}>
          {showStaffName && message.staffName && !hasPhoto ? (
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
            <ActionBar actions={message.actions} />

            <View style={styles.footer}>
              <CopyButton text={message.content} />
            </View>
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
  assistantRow: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm, flex: 1 },
  avatarColumn: { alignItems: 'center', gap: 3, width: 40, paddingTop: 2 },
  avatarName: {
    fontSize: 9.5,
    lineHeight: 12,
    fontWeight: '600',
    letterSpacing: 0,
    color: colors.textMuted,
    textAlign: 'center',
  },
  assistantWrap: { flex: 1, maxWidth: '96%', gap: 6 },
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
