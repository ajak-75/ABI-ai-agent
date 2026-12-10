import type { SQLiteDatabase } from 'expo-sqlite';
import * as SQLite from 'expo-sqlite';

import type {
  AuditEntry,
  ChatMessage,
  DataStore,
  NewChatMessage,
  NewStaff,
  NewWorkTask,
  Staff,
  StaffPatch,
  StaffSkill,
  Thread,
  WorkTask,
  WorkTaskStatus,
} from '../store/types';
import { newId, now } from './id';

const DATABASE_NAME = 'abiceo.db';

interface StaffRow {
  id: string;
  name: string;
  role: string;
  emoji: string;
  color: string;
  avatar_uri: string | null;
  duties: string;
  tone: string;
  skills: string;
  is_active: number;
  created_at: number;
  updated_at: number;
}

interface ThreadRow {
  id: string;
  staff_id: string | null;
  kind: string;
  title: string;
  created_at: number;
  updated_at: number;
}

interface MessageRow {
  id: string;
  thread_id: string;
  role: string;
  content: string;
  staff_id: string | null;
  staff_name: string | null;
  staff_emoji: string | null;
  sources: string | null;
  actions: string | null;
  created_at: number;
}

interface TaskRow {
  id: string;
  staff_id: string | null;
  staff_name: string | null;
  title: string;
  detail: string | null;
  due_label: string | null;
  status: string;
  source: string;
  created_at: number;
  updated_at: number;
}

interface SettingRow {
  key: string;
  value: string;
}

interface AuditRow {
  id: string;
  action: string;
  detail: string | null;
  created_at: number;
}

function parseJson<T>(raw: string | null, fallback: T): T {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function mapStaff(row: StaffRow): Staff {
  return {
    id: row.id,
    name: row.name,
    role: row.role,
    emoji: row.emoji,
    color: row.color,
    avatarUri: row.avatar_uri && row.avatar_uri.length > 0 ? row.avatar_uri : null,
    duties: row.duties,
    tone: row.tone,
    skills: parseJson<StaffSkill[]>(row.skills, []),
    isActive: row.is_active === 1,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function mapThread(row: ThreadRow): Thread {
  return {
    id: row.id,
    staffId: row.staff_id,
    kind: row.kind === 'meeting' ? 'meeting' : 'staff',
    title: row.title,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function mapMessage(row: MessageRow): ChatMessage {
  return {
    id: row.id,
    threadId: row.thread_id,
    role: row.role === 'user' ? 'user' : 'assistant',
    content: row.content,
    staffId: row.staff_id,
    staffName: row.staff_name,
    staffEmoji: row.staff_emoji,
    sources: parseJson(row.sources, []),
    actions: parseJson(row.actions, []),
    createdAt: row.created_at,
  };
}

function mapTask(row: TaskRow): WorkTask {
  return {
    id: row.id,
    staffId: row.staff_id,
    staffName: row.staff_name,
    title: row.title,
    detail: row.detail,
    dueLabel: row.due_label,
    status: row.status === 'done' ? 'done' : 'open',
    source: row.source,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

const CREATE_TABLES = [
  `CREATE TABLE IF NOT EXISTS staff (
    id TEXT PRIMARY KEY NOT NULL,
    name TEXT NOT NULL,
    role TEXT NOT NULL,
    emoji TEXT NOT NULL DEFAULT '🧑‍💼',
    color TEXT NOT NULL DEFAULT '#1A1A1A',
    avatar_uri TEXT,
    duties TEXT NOT NULL DEFAULT '',
    tone TEXT NOT NULL DEFAULT '',
    skills TEXT NOT NULL DEFAULT '[]',
    is_active INTEGER NOT NULL DEFAULT 1,
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL
  );`,
  `CREATE TABLE IF NOT EXISTS threads (
    id TEXT PRIMARY KEY NOT NULL,
    staff_id TEXT,
    kind TEXT NOT NULL DEFAULT 'staff',
    title TEXT NOT NULL,
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL
  );`,
  `CREATE INDEX IF NOT EXISTS idx_threads_staff ON threads (kind, staff_id);`,
  `CREATE TABLE IF NOT EXISTS staff_messages (
    id TEXT PRIMARY KEY NOT NULL,
    thread_id TEXT NOT NULL,
    role TEXT NOT NULL,
    content TEXT NOT NULL,
    staff_id TEXT,
    staff_name TEXT,
    staff_emoji TEXT,
    sources TEXT,
    actions TEXT,
    created_at INTEGER NOT NULL
  );`,
  `CREATE INDEX IF NOT EXISTS idx_staff_messages_thread
    ON staff_messages (thread_id, created_at);`,
  `CREATE TABLE IF NOT EXISTS work_tasks (
    id TEXT PRIMARY KEY NOT NULL,
    staff_id TEXT,
    staff_name TEXT,
    title TEXT NOT NULL,
    detail TEXT,
    due_label TEXT,
    status TEXT NOT NULL DEFAULT 'open',
    source TEXT NOT NULL DEFAULT 'manual',
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL
  );`,
  `CREATE INDEX IF NOT EXISTS idx_work_tasks_status ON work_tasks (status, created_at DESC);`,
  `CREATE TABLE IF NOT EXISTS settings (
    key TEXT PRIMARY KEY NOT NULL,
    value TEXT NOT NULL,
    updated_at INTEGER NOT NULL
  );`,
  `CREATE TABLE IF NOT EXISTS audit_logs (
    id TEXT PRIMARY KEY NOT NULL,
    action TEXT NOT NULL,
    detail TEXT,
    created_at INTEGER NOT NULL
  );`,
];

/**
 * Adds columns introduced after a table already exists on the device.
 * `CREATE TABLE IF NOT EXISTS` never alters an old table, so an install from
 * v3 would otherwise lose the profile photo after the update.
 */
async function ensureStaffColumns(db: SQLiteDatabase): Promise<void> {
  const columns = await db.getAllAsync<{ name: string }>('PRAGMA table_info(staff);');
  const names = new Set(columns.map((column) => column.name));
  if (!names.has('avatar_uri')) {
    await db.execAsync('ALTER TABLE staff ADD COLUMN avatar_uri TEXT;');
  }
}

/** expo-sqlite adapter (Android / iOS build). */
export class SqliteStore implements DataStore {
  private db: SQLiteDatabase | null = null;

  async init(): Promise<void> {
    const db = await SQLite.openDatabaseAsync(DATABASE_NAME);
    this.db = db;
    await db.execAsync('PRAGMA journal_mode = WAL;');
    await db.execAsync('PRAGMA busy_timeout = 3000;');
    for (const statement of CREATE_TABLES) {
      await db.execAsync(statement);
    }
    await ensureStaffColumns(db);
  }

  private async handle(): Promise<SQLiteDatabase> {
    if (!this.db) {
      await this.init();
    }
    if (!this.db) throw new Error('데이터베이스를 열지 못했습니다.');
    return this.db;
  }

  async listStaff(): Promise<Staff[]> {
    const db = await this.handle();
    const rows = await db.getAllAsync<StaffRow>(
      'SELECT * FROM staff ORDER BY is_active DESC, created_at ASC;'
    );
    return rows.map(mapStaff);
  }

  async getStaff(id: string): Promise<Staff | null> {
    const db = await this.handle();
    const row = await db.getFirstAsync<StaffRow>('SELECT * FROM staff WHERE id = ?;', id);
    return row ? mapStaff(row) : null;
  }

  async createStaff(input: NewStaff): Promise<Staff> {
    const db = await this.handle();
    const timestamp = now();
    const staff: Staff = {
      id: newId('staff'),
      name: input.name.trim(),
      role: input.role.trim(),
      emoji: input.emoji?.trim() || '🧑‍💼',
      color: input.color?.trim() || '#1A1A1A',
      avatarUri: input.avatarUri?.trim() || null,
      duties: input.duties.trim(),
      tone: input.tone?.trim() || '',
      skills: input.skills ?? [],
      isActive: input.isActive ?? true,
      createdAt: timestamp,
      updatedAt: timestamp,
    };

    await db.runAsync(
      `INSERT INTO staff
        (id, name, role, emoji, color, avatar_uri, duties, tone, skills, is_active, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?);`,
      staff.id,
      staff.name,
      staff.role,
      staff.emoji,
      staff.color,
      staff.avatarUri,
      staff.duties,
      staff.tone,
      JSON.stringify(staff.skills),
      staff.isActive ? 1 : 0,
      staff.createdAt,
      staff.updatedAt
    );

    return staff;
  }

  async updateStaff(id: string, patch: StaffPatch): Promise<Staff | null> {
    const db = await this.handle();
    const current = await this.getStaff(id);
    if (!current) return null;

    const next: Staff = {
      ...current,
      ...patch,
      id: current.id,
      createdAt: current.createdAt,
      updatedAt: now(),
    };

    await db.runAsync(
      `UPDATE staff SET name = ?, role = ?, emoji = ?, color = ?, avatar_uri = ?, duties = ?, tone = ?,
        skills = ?, is_active = ?, updated_at = ? WHERE id = ?;`,
      next.name,
      next.role,
      next.emoji,
      next.color,
      next.avatarUri,
      next.duties,
      next.tone,
      JSON.stringify(next.skills),
      next.isActive ? 1 : 0,
      next.updatedAt,
      id
    );

    return next;
  }

  async deleteStaff(id: string): Promise<void> {
    const db = await this.handle();
    await db.withTransactionAsync(async () => {
      await db.runAsync('DELETE FROM staff WHERE id = ?;', id);
      await db.runAsync('DELETE FROM threads WHERE staff_id = ?;', id);
    });
  }

  async countStaff(): Promise<number> {
    const db = await this.handle();
    const row = await db.getFirstAsync<{ count: number }>('SELECT COUNT(*) AS count FROM staff;');
    return row?.count ?? 0;
  }

  async getOrCreateThread(staffId: string | null): Promise<Thread> {
    const db = await this.handle();
    const kind = staffId ? 'staff' : 'meeting';
    const existing = staffId
      ? await db.getFirstAsync<ThreadRow>(
          "SELECT * FROM threads WHERE kind = 'staff' AND staff_id = ? LIMIT 1;",
          staffId
        )
      : await db.getFirstAsync<ThreadRow>(
          "SELECT * FROM threads WHERE kind = 'meeting' AND staff_id IS NULL LIMIT 1;"
        );
    if (existing) return mapThread(existing);

    const timestamp = now();
    const thread: Thread = {
      id: newId('thr'),
      staffId,
      kind,
      title: staffId ? '업무실' : '전체 회의',
      createdAt: timestamp,
      updatedAt: timestamp,
    };
    await db.runAsync(
      `INSERT INTO threads (id, staff_id, kind, title, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?);`,
      thread.id,
      thread.staffId,
      thread.kind,
      thread.title,
      thread.createdAt,
      thread.updatedAt
    );
    return thread;
  }

  async listThreads(): Promise<Thread[]> {
    const db = await this.handle();
    const rows = await db.getAllAsync<ThreadRow>(
      'SELECT * FROM threads ORDER BY updated_at DESC;'
    );
    return rows.map(mapThread);
  }

  async listMessages(threadId: string, limit = 200): Promise<ChatMessage[]> {
    const db = await this.handle();
    const rows = await db.getAllAsync<MessageRow>(
      `SELECT * FROM staff_messages WHERE thread_id = ?
        ORDER BY created_at DESC, rowid DESC LIMIT ?;`,
      threadId,
      limit
    );
    return rows.reverse().map(mapMessage);
  }

  async appendMessage(input: NewChatMessage): Promise<ChatMessage> {
    const db = await this.handle();
    const message: ChatMessage = {
      id: newId('msg'),
      threadId: input.threadId,
      role: input.role,
      content: input.content,
      staffId: input.staffId ?? null,
      staffName: input.staffName ?? null,
      staffEmoji: input.staffEmoji ?? null,
      sources: input.sources ?? [],
      actions: input.actions ?? [],
      createdAt: now(),
    };

    await db.runAsync(
      `INSERT INTO staff_messages
        (id, thread_id, role, content, staff_id, staff_name, staff_emoji, sources, actions, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?);`,
      message.id,
      message.threadId,
      message.role,
      message.content,
      message.staffId,
      message.staffName,
      message.staffEmoji,
      JSON.stringify(message.sources),
      JSON.stringify(message.actions),
      message.createdAt
    );
    await db.runAsync('UPDATE threads SET updated_at = ? WHERE id = ?;', message.createdAt, message.threadId);

    return message;
  }

  async clearThread(threadId: string): Promise<void> {
    const db = await this.handle();
    await db.runAsync('DELETE FROM staff_messages WHERE thread_id = ?;', threadId);
  }

  async listTasks(): Promise<WorkTask[]> {
    const db = await this.handle();
    const rows = await db.getAllAsync<TaskRow>(
      "SELECT * FROM work_tasks ORDER BY status = 'done' ASC, created_at DESC LIMIT 300;"
    );
    return rows.map(mapTask);
  }

  async createTask(input: NewWorkTask): Promise<WorkTask> {
    const db = await this.handle();
    const timestamp = now();
    const task: WorkTask = {
      id: newId('task'),
      staffId: input.staffId ?? null,
      staffName: input.staffName ?? null,
      title: input.title.trim(),
      detail: input.detail ?? null,
      dueLabel: input.dueLabel ?? null,
      status: 'open',
      source: input.source ?? 'manual',
      createdAt: timestamp,
      updatedAt: timestamp,
    };

    await db.runAsync(
      `INSERT INTO work_tasks
        (id, staff_id, staff_name, title, detail, due_label, status, source, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?);`,
      task.id,
      task.staffId,
      task.staffName,
      task.title,
      task.detail,
      task.dueLabel,
      task.status,
      task.source,
      task.createdAt,
      task.updatedAt
    );
    return task;
  }

  async setTaskStatus(id: string, status: WorkTaskStatus): Promise<void> {
    const db = await this.handle();
    await db.runAsync(
      'UPDATE work_tasks SET status = ?, updated_at = ? WHERE id = ?;',
      status,
      now(),
      id
    );
  }

  async deleteTask(id: string): Promise<void> {
    const db = await this.handle();
    await db.runAsync('DELETE FROM work_tasks WHERE id = ?;', id);
  }

  async getSetting(key: string): Promise<string | null> {
    const db = await this.handle();
    const row = await db.getFirstAsync<SettingRow>('SELECT * FROM settings WHERE key = ?;', key);
    return row?.value ?? null;
  }

  async setSetting(key: string, value: string): Promise<void> {
    const db = await this.handle();
    await db.runAsync(
      `INSERT INTO settings (key, value, updated_at) VALUES (?, ?, ?)
       ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at;`,
      key,
      value,
      now()
    );
  }

  async recordAudit(action: string, detail?: string | null): Promise<void> {
    const db = await this.handle();
    await db.runAsync(
      'INSERT INTO audit_logs (id, action, detail, created_at) VALUES (?, ?, ?, ?);',
      newId('audit'),
      action,
      detail ?? null,
      now()
    );
  }

  async listAudit(limit = 50): Promise<AuditEntry[]> {
    const db = await this.handle();
    const rows = await db.getAllAsync<AuditRow>(
      'SELECT * FROM audit_logs ORDER BY created_at DESC LIMIT ?;',
      limit
    );
    return rows.map((row) => ({
      id: row.id,
      action: row.action,
      detail: row.detail,
      createdAt: row.created_at,
    }));
  }

  async clearConversations(): Promise<void> {
    const db = await this.handle();
    await db.execAsync('DELETE FROM staff_messages;');
  }

  async resetAll(): Promise<void> {
    const db = await this.handle();
    await db.withTransactionAsync(async () => {
      await db.execAsync('DELETE FROM staff_messages;');
      await db.execAsync('DELETE FROM threads;');
      await db.execAsync('DELETE FROM work_tasks;');
      await db.execAsync('DELETE FROM audit_logs;');
      await db.execAsync('DELETE FROM settings;');
      await db.execAsync('DELETE FROM staff;');
    });
  }
}
