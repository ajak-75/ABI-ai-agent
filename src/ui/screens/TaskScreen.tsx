import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from '@react-navigation/native';
import { useCallback, useEffect, useMemo, useState } from 'react';
import {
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
import { confirmAction } from '../confirm';
import { noFocusRing } from '../inputStyles';
import { Card } from '../components/Card';
import { EmptyState } from '../components/EmptyState';
import { Monogram } from '../components/Monogram';
import { PrimaryButton } from '../components/PrimaryButton';
import { Screen } from '../components/Screen';

type Filter = 'all' | string;

export function TaskScreen() {
  const { staff, version, bumpVersion } = useApp();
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

  useEffect(() => {
    void load();
  }, [load, version]);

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
    confirmAction(
      { title: '할 일을 지울까요?', message: task.title, confirmLabel: '지우기' },
      () => {
        void (async () => {
          const store = await getStore();
          await store.deleteTask(task.id);
          await load();
        })();
      }
    );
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
    <Screen title="할일" subtitle={`미완료 ${openTasks.length}건 · 완료 ${doneTasks.length}건`}>
      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        {perStaff.length > 0 ? (
          <Card style={styles.todayCard}>
            <View style={styles.todayHeader}>
              <Text style={styles.todayTitle}>직원별 현황</Text>
              <Text style={styles.todayCount}>
                {doneTasks.length} / {tasks.length}
              </Text>
            </View>
            {perStaff.map((row) => {
              const total = row.open + row.done;
              const ratio = total === 0 ? 0 : row.done / total;
              return (
                <Pressable
                  key={row.staff.id}
                  onPress={() => setFilter(filter === row.staff.id ? 'all' : row.staff.id)}
                  style={({ pressed }) => [styles.staffStatusRow, pressed && styles.pressed]}
                >
                  <Monogram
                    name={row.staff.name}
                    seed={row.staff.id}
                    color={row.staff.color}
                    size={24}
                  />
                  <View style={styles.staffStatusBody}>
                    <View style={styles.staffStatusTop}>
                      <Text style={styles.staffStatusName}>{row.staff.name}</Text>
                      <Text style={styles.staffStatusCount}>
                        미완료 {row.open} · 완료 {row.done}
                      </Text>
                    </View>
                    <View style={styles.progressTrack}>
                      <View style={[styles.progressFill, { width: `${Math.round(ratio * 100)}%` }]} />
                    </View>
                  </View>
                </Pressable>
              );
            })}
          </Card>
        ) : null}

        <View style={styles.addRow}>
          <TextInput
            style={styles.addInput}
            value={newTitle}
            onChangeText={setNewTitle}
            placeholder={`${filterLabel} 직원에게 할 일 추가`}
            placeholderTextColor={colors.placeholder}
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
          {staff.map((member) => {
            const active = filter === member.id;
            return (
              <Pressable
                key={member.id}
                onPress={() => setFilter(member.id)}
                style={[styles.filterChip, active && styles.filterChipActive]}
              >
                <Monogram
                  name={member.name}
                  seed={member.id}
                  color={member.color}
                  size={16}
                  variant={active ? 'onDark' : 'solid'}
                />
                <Text style={[styles.filterLabel, active && styles.filterLabelActive]} numberOfLines={1}>
                  {member.name}
                </Text>
              </Pressable>
            );
          })}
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
            const done = task.status === 'done';
            return (
              <Card key={task.id} style={styles.taskCard} padded={false}>
                <View style={styles.taskRow}>
                  <Pressable
                    accessibilityLabel={done ? '완료 취소' : '완료 표시'}
                    onPress={() => void toggle(task)}
                    style={[styles.checkbox, done && styles.checkboxDone]}
                  >
                    {done ? <Ionicons name="checkmark" size={13} color={colors.onAccent} /> : null}
                  </Pressable>
                  <View style={styles.taskBody}>
                    <Text style={[styles.taskTitle, done && styles.taskTitleDone]}>{task.title}</Text>
                    {task.detail ? <Text style={styles.taskDetail}>{task.detail}</Text> : null}
                    <View style={styles.taskMeta}>
                      <Text style={styles.taskOwner}>{task.staffName ?? '공통'}</Text>
                      {task.dueLabel ? (
                        <>
                          <Text style={styles.metaDot}>·</Text>
                          <Text style={styles.taskDue}>{task.dueLabel}</Text>
                        </>
                      ) : null}
                    </View>
                  </View>
                  <Pressable onPress={() => remove(task)} hitSlop={8} style={styles.deleteButton}>
                    <Ionicons name="close" size={15} color={colors.textFaint} />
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
  content: { paddingHorizontal: spacing.xl, paddingBottom: spacing.xxl, gap: spacing.md },
  todayCard: { gap: spacing.md },
  todayHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  todayTitle: {
    fontSize: 12.5,
    fontWeight: '600',
    letterSpacing: 0.8,
    color: colors.text,
  },
  todayCount: { fontSize: 11, fontWeight: '600', letterSpacing: 0.4, color: colors.textFaint },
  staffStatusRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm + 2 },
  staffStatusBody: { flex: 1, gap: 5 },
  staffStatusTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  staffStatusName: { fontSize: 12.5, fontWeight: '600', color: colors.text },
  staffStatusCount: { fontSize: 10.5, color: colors.textMuted },
  progressTrack: {
    height: 3,
    borderRadius: 2,
    backgroundColor: colors.divider,
    overflow: 'hidden',
  },
  progressFill: { height: 3, borderRadius: 2, backgroundColor: colors.accent },
  addRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  addInput: {
    flex: 1,
    ...noFocusRing,
    height: 44,
    borderRadius: radius.md,
    backgroundColor: colors.surfaceMuted,
    paddingHorizontal: spacing.md,
    fontSize: 13,
    color: colors.text,
  },
  filterRow: { gap: 6, alignItems: 'center' },
  filterChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    maxWidth: 140,
    paddingHorizontal: spacing.md,
    paddingVertical: 5,
    borderRadius: radius.pill,
    backgroundColor: colors.surface,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
  },
  filterChipActive: { backgroundColor: colors.accent, borderColor: colors.accent },
  filterLabel: {
    fontSize: 11.5,
    fontWeight: '600',
    letterSpacing: 0.1,
    color: colors.textMuted,
  },
  filterLabelActive: { color: colors.onAccent },
  taskCard: { paddingVertical: spacing.md, paddingHorizontal: spacing.lg },
  taskRow: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.md },
  checkbox: {
    width: 20,
    height: 20,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 1,
  },
  checkboxDone: { backgroundColor: colors.accent, borderColor: colors.accent },
  taskBody: { flex: 1, gap: 3 },
  taskTitle: {
    fontSize: 13.5,
    fontWeight: '600',
    letterSpacing: -0.2,
    color: colors.text,
    lineHeight: 20,
  },
  taskTitleDone: { color: colors.textFaint, textDecorationLine: 'line-through' },
  taskDetail: { fontSize: 11.5, lineHeight: 17, color: colors.textMuted },
  taskMeta: { flexDirection: 'row', flexWrap: 'wrap', gap: 5, marginTop: 3, alignItems: 'center' },
  taskOwner: { fontSize: 10.5, fontWeight: '600', letterSpacing: 0.2, color: colors.textMuted },
  metaDot: { fontSize: 10.5, color: colors.textFaint },
  taskDue: { fontSize: 10.5, fontWeight: '600', letterSpacing: 0.2, color: colors.warning },
  deleteButton: { padding: 2 },
  pressed: { opacity: 0.7 },
});
