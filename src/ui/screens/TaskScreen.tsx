import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from '@react-navigation/native';
import { useCallback, useMemo, useState } from 'react';
import {
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import { getStore } from '../../store';
import type { WorkTask } from '../../store/types';
import { colors, radius, spacing } from '../../theme';
import { useApp } from '../AppContext';
import { Card } from '../components/Card';
import { Chip } from '../components/Chip';
import { EmptyState } from '../components/EmptyState';
import { PrimaryButton } from '../components/PrimaryButton';
import { Screen } from '../components/Screen';

type Filter = 'all' | string;

export function TaskScreen() {
  const { staff, brandTitle, version, bumpVersion } = useApp();
  const [tasks, setTasks] = useState<WorkTask[]>([]);
  const [filter, setFilter] = useState<Filter>('all');
  const [newTitle, setNewTitle] = useState('');

  const load = useCallback(async () => {
    const store = await getStore();
    setTasks(await store.listTasks());
  }, []);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load, version])
  );

  const openTasks = tasks.filter((task) => task.status === 'open');
  const doneTasks = tasks.filter((task) => task.status === 'done');

  const visible = filter === 'all' ? tasks : tasks.filter((task) => task.staffId === filter);

  const perStaff = useMemo(
    () =>
      staff.map((member) => {
        const own = tasks.filter((task) => task.staffId === member.id);
        return {
          staff: member,
          open: own.filter((task) => task.status === 'open').length,
          done: own.filter((task) => task.status === 'done').length,
        };
      }),
    [staff, tasks]
  );

  const toggle = async (task: WorkTask) => {
    const store = await getStore();
    await store.setTaskStatus(task.id, task.status === 'open' ? 'done' : 'open');
    await load();
    bumpVersion();
  };

  const remove = (task: WorkTask) => {
    Alert.alert('할 일을 지울까요?', task.title, [
      { text: '취소', style: 'cancel' },
      {
        text: '지우기',
        style: 'destructive',
        onPress: () => {
          void (async () => {
            const store = await getStore();
            await store.deleteTask(task.id);
            await load();
          })();
        },
      },
    ]);
  };

  const addTask = async () => {
    const title = newTitle.trim();
    if (!title) return;
    const owner = filter !== 'all' ? staff.find((member) => member.id === filter) : staff[0];
    const store = await getStore();
    await store.createTask({
      staffId: owner?.id ?? null,
      staffName: owner?.name ?? null,
      title,
      source: 'manual',
    });
    setNewTitle('');
    await load();
    bumpVersion();
  };

  const filterLabel = filter === 'all' ? '전체' : staff.find((member) => member.id === filter)?.name ?? '전체';

  return (
    <Screen title="할일" subtitle={`${brandTitle} · 직원별 체크리스트 (미완료 ${openTasks.length}건)`}>
      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        <Card style={styles.todayCard}>
          <View style={styles.todayHeader}>
            <Text style={styles.todayTitle}>오늘의 직원별 업무 현황</Text>
            <Text style={styles.todayCount}>
              완료 {doneTasks.length} / 전체 {tasks.length}
            </Text>
          </View>
          {perStaff.length === 0 ? (
            <Text style={styles.todayEmpty}>직원을 먼저 채용하면 업무 현황이 표시됩니다.</Text>
          ) : (
            perStaff.map((row) => {
              const total = row.open + row.done;
              const ratio = total === 0 ? 0 : row.done / total;
              return (
                <Pressable
                  key={row.staff.id}
                  onPress={() => setFilter(filter === row.staff.id ? 'all' : row.staff.id)}
                  style={styles.staffStatusRow}
                >
                  <Text style={styles.staffEmoji}>{row.staff.emoji}</Text>
                  <View style={styles.staffStatusBody}>
                    <View style={styles.staffStatusTop}>
                      <Text style={styles.staffStatusName}>{row.staff.name}</Text>
                      <Text style={styles.staffStatusCount}>
                        미완료 {row.open} · 완료 {row.done}
                      </Text>
                    </View>
                    <View style={styles.progressTrack}>
                      <View
                        style={[
                          styles.progressFill,
                          { width: `${Math.round(ratio * 100)}%`, backgroundColor: row.staff.color },
                        ]}
                      />
                    </View>
                  </View>
                </Pressable>
              );
            })
          )}
        </Card>

        <View style={styles.addRow}>
          <TextInput
            style={styles.addInput}
            value={newTitle}
            onChangeText={setNewTitle}
            placeholder={`${filterLabel} 직원에게 할 일 추가`}
            placeholderTextColor={colors.textFaint}
            maxLength={80}
            returnKeyType="done"
            onSubmitEditing={() => void addTask()}
          />
          <PrimaryButton label="추가" small onPress={() => void addTask()} disabled={!newTitle.trim()} />
        </View>

        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filterRow}>
          <Pressable
            onPress={() => setFilter('all')}
            style={[styles.filterChip, filter === 'all' && styles.filterChipActive]}
          >
            <Text style={[styles.filterLabel, filter === 'all' && styles.filterLabelActive]}>전체</Text>
          </Pressable>
          {staff.map((member) => (
            <Pressable
              key={member.id}
              onPress={() => setFilter(member.id)}
              style={[styles.filterChip, filter === member.id && styles.filterChipActive]}
            >
              <Text style={styles.filterEmoji}>{member.emoji}</Text>
              <Text
                style={[styles.filterLabel, filter === member.id && styles.filterLabelActive]}
                numberOfLines={1}
              >
                {member.name}
              </Text>
            </Pressable>
          ))}
        </ScrollView>

        {visible.length === 0 ? (
          <Card>
            <EmptyState
              icon="checkbox-outline"
              title="할 일이 없습니다"
              description="업무실에서 지시하면 직원이 할 일을 뽑아 여기에 저장합니다."
            />
          </Card>
        ) : (
          visible.map((task) => {
            const owner = staff.find((member) => member.id === task.staffId);
            const done = task.status === 'done';
            return (
              <Card key={task.id} style={styles.taskCard}>
                <View style={styles.taskRow}>
                  <Pressable
                    accessibilityLabel={done ? '완료 취소' : '완료 표시'}
                    onPress={() => void toggle(task)}
                    style={[styles.checkbox, done && styles.checkboxDone]}
                  >
                    {done ? <Ionicons name="checkmark" size={14} color={colors.onAccent} /> : null}
                  </Pressable>
                  <View style={styles.taskBody}>
                    <Text style={[styles.taskTitle, done && styles.taskTitleDone]}>{task.title}</Text>
                    {task.detail ? <Text style={styles.taskDetail}>{task.detail}</Text> : null}
                    <View style={styles.taskMeta}>
                      {owner ? (
                        <Chip label={`${owner.emoji} ${owner.name}`} tone="accent" />
                      ) : task.staffName ? (
                        <Chip label={task.staffName} tone="accent" />
                      ) : (
                        <Chip label="공통" tone="neutral" />
                      )}
                      {task.dueLabel ? <Chip label={task.dueLabel} tone="warning" /> : null}
                    </View>
                  </View>
                  <Pressable onPress={() => remove(task)} hitSlop={8} style={styles.deleteButton}>
                    <Ionicons name="close" size={16} color={colors.textFaint} />
                  </Pressable>
                </View>
              </Card>
            );
          })
        )}
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: spacing.lg, paddingBottom: spacing.xxl, gap: spacing.md },
  todayCard: { gap: spacing.sm },
  todayHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  todayTitle: { fontSize: 14, fontWeight: '800', color: colors.text },
  todayCount: { fontSize: 11, color: colors.textMuted, fontWeight: '700' },
  todayEmpty: { fontSize: 12, color: colors.textMuted },
  staffStatusRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingVertical: 3 },
  staffEmoji: { fontSize: 18, width: 24, textAlign: 'center' },
  staffStatusBody: { flex: 1, gap: 4 },
  staffStatusTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  staffStatusName: { fontSize: 13, fontWeight: '700', color: colors.text },
  staffStatusCount: { fontSize: 10.5, color: colors.textMuted },
  progressTrack: {
    height: 5,
    borderRadius: 3,
    backgroundColor: colors.surfaceMuted,
    overflow: 'hidden',
  },
  progressFill: { height: 5, borderRadius: 3 },
  addRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  addInput: {
    flex: 1,
    height: 42,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    paddingHorizontal: spacing.md,
    fontSize: 13,
    color: colors.text,
  },
  filterRow: { gap: spacing.sm },
  filterChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    maxWidth: 130,
    paddingHorizontal: spacing.md,
    paddingVertical: 6,
    borderRadius: radius.pill,
    backgroundColor: colors.surface,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
  },
  filterChipActive: { backgroundColor: colors.accent, borderColor: colors.accent },
  filterEmoji: { fontSize: 12 },
  filterLabel: { fontSize: 12, fontWeight: '700', color: colors.textMuted },
  filterLabelActive: { color: colors.onAccent },
  taskCard: { paddingVertical: spacing.md },
  taskRow: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.md },
  checkbox: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 1.5,
    borderColor: colors.borderStrong,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 1,
  },
  checkboxDone: { backgroundColor: colors.success, borderColor: colors.success },
  taskBody: { flex: 1, gap: 3 },
  taskTitle: { fontSize: 14, fontWeight: '700', color: colors.text, lineHeight: 20 },
  taskTitleDone: { color: colors.textFaint, textDecorationLine: 'line-through' },
  taskDetail: { fontSize: 11.5, lineHeight: 17, color: colors.textMuted },
  taskMeta: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs, marginTop: 2 },
  deleteButton: { padding: 2 },
});
