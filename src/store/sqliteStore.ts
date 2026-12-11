import type { SQLiteDatabase } from 'expo-sqlite';
import * as SQLite from 'expo-sqlite';

import type {
  AuditEntry,
  ChatMessage,
  DataStore,
  DocumentKind,
  DocumentMeta,
  DocumentPatch,
  MiniApp,
  MiniAppKind,
  MiniAppPatch,
  NewChatMessage,
  NewMiniApp,
  NewStaff,
  NewVaultDocument,
  NewWorkTask,
  Staff,
  StaffPatch,
  StaffSkill,
  Thread,
  VaultDocument,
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

interface DocumentRow {
  id: string;
  kind: string;
  title: string;
  plain_text: string;
  html: string;
  staff_id: string | null;
  staff_name: string | null;
  meta: string | null;
  favorite: number;
  created_at: number;
  updated_at: number;
}

interface MiniAppRow {
  id: string;
  title: string;
  prompt: string;
  kind: string;
  html: string;
  staff_id: string | null;
  staff_name: string | null;
  favorite: number;
  open_count: number;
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

function mapDocument(row: DocumentRow): VaultDocument {
  return {
    id: row.id,
    kind: row.kind as DocumentKind,
    title: row.title,
    text: row.plain_text,
    html: row.html,
    staffId: row.staff_id,
    staffName: row.staff_name,
    meta: parseJson<DocumentMeta>(row.meta, { topic: row.title }),
    favorite: row.favorite === 1,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function mapMiniApp(row: MiniAppRow): MiniApp {
  return {
    id: row.id,
    title: row.title,
    prompt: row.prompt,
    kind: row.kind as MiniAppKind,
    html: row.html,
    staffId: row.staff_id,
    staffName: row.staff_name,
    favorite: row.favorite === 1,
    openCount: row.open_count,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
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
    color TEXT NOT NULL DEFAULT '#EFEBE3',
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
  `CREATE TABLE IF NOT EXISTS documents (
    id TEXT PRIMARY KEY NOT NULL,
    kind TEXT NOT NULL,
    title TEXT NOT NULL,
    plain_text TEXT NOT NULL,
    html TEXT NOT NULL,
    staff_id TEXT,
    staff_name TEXT,
    meta TEXT NOT NULL DEFAULT '{}',
    favorite INTEGER NOT NULL DEFAULT 0,
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL
  );`,
  `CREATE INDEX IF NOT EXISTS idx_documents_kind ON documents (kind, created_at DESC);`,
  `CREATE TABLE IF NOT EXISTS mini_apps (
    id TEXT PRIMARY KEY NOT NULL,
    title TEXT NOT NULL,
    prompt TEXT NOT NULL,
    kind TEXT NOT NULL,
    html TEXT NOT NULL,
    staff_id TEXT,
    staff_name TEXT,
    favorite INTEGER NOT NULL DEFAULT 0,
    open_count INTEGER NOT NULL DEFAULT 0,
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL
  );`,
];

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
      color: input.color?.trim() || '#EFEBE3',
      duties: input.duties.trim(),
      tone: input.tone?.trim() || '',
      skills: input.skills ?? [],
      isActive: input.isActive ?? true,
      createdAt: timestamp,
      updatedAt: timestamp,
    };

    await db.runAsync(
      `INSERT INTO staff
        (id, name, role, emoji, color, duties, tone, skills, is_active, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?);`,
      staff.id,
      staff.name,
      staff.role,
      staff.emoji,
      staff.color,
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
      `UPDATE staff SET name = ?, role = ?, emoji = ?, color = ?, duties = ?, tone = ?,
        skills = ?, is_active = ?, updated_at = ? WHERE id = ?;`,
      next.name,
      next.role,
      next.emoji,
      next.color,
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

  async listDocuments(kind?: DocumentKind): Promise<VaultDocument[]> {
    const db = await this.handle();
    const rows = kind
      ? await db.getAllAsync<DocumentRow>(
          'SELECT * FROM documents WHERE kind = ? ORDER BY favorite DESC, created_at DESC LIMIT 300;',
          kind
        )
      : await db.getAllAsync<DocumentRow>(
          'SELECT * FROM documents ORDER BY favorite DESC, created_at DESC LIMIT 300;'
        );
    return rows.map(mapDocument);
  }

  async getDocument(id: string): Promise<VaultDocument | null> {
    const db = await this.handle();
    const row = await db.getFirstAsync<DocumentRow>('SELECT * FROM documents WHERE id = ?;', id);
    return row ? mapDocument(row) : null;
  }

  async createDocument(input: NewVaultDocument): Promise<VaultDocument> {
    const db = await this.handle();
    const timestamp = now();
    const document: VaultDocument = {
      id: newId('doc'),
      kind: input.kind,
      title: input.title.trim(),
      text: input.text,
      html: input.html,
      staffId: input.staffId ?? null,
      staffName: input.staffName ?? null,
      meta: input.meta,
      favorite: input.favorite ?? false,
      createdAt: timestamp,
      updatedAt: timestamp,
    };
    await db.runAsync(
      `INSERT INTO documents
        (id, kind, title, plain_text, html, staff_id, staff_name, meta, favorite, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?);`,
      document.id,
      document.kind,
      document.title,
      document.text,
      document.html,
      document.staffId,
      document.staffName,
      JSON.stringify(document.meta),
      document.favorite ? 1 : 0,
      document.createdAt,
      document.updatedAt
    );
    return document;
  }

  async updateDocument(id: string, patch: DocumentPatch): Promise<VaultDocument | null> {
    const db = await this.handle();
    const current = await this.getDocument(id);
    if (!current) return null;
    const next: VaultDocument = {
      ...current,
      ...patch,
      id: current.id,
      updatedAt: now(),
    };
    await db.runAsync(
      'UPDATE documents SET title = ?, favorite = ?, plain_text = ?, html = ?, meta = ?, updated_at = ? WHERE id = ?;',
      next.title,
      next.favorite ? 1 : 0,
      next.text,
      next.html,
      JSON.stringify(next.meta),
      next.updatedAt,
      id
    );
    return next;
  }

  async deleteDocument(id: string): Promise<void> {
    const db = await this.handle();
    await db.runAsync('DELETE FROM documents WHERE id = ?;', id);
  }

  async listMiniApps(): Promise<MiniApp[]> {
    const db = await this.handle();
    const rows = await db.getAllAsync<MiniAppRow>(
      'SELECT * FROM mini_apps ORDER BY favorite DESC, updated_at DESC LIMIT 200;'
    );
    return rows.map(mapMiniApp);
  }

  async getMiniApp(id: string): Promise<MiniApp | null> {
    const db = await this.handle();
    const row = await db.getFirstAsync<MiniAppRow>('SELECT * FROM mini_apps WHERE id = ?;', id);
    return row ? mapMiniApp(row) : null;
  }

  async createMiniApp(input: NewMiniApp): Promise<MiniApp> {
    const db = await this.handle();
    const timestamp = now();
    const app: MiniApp = {
      id: newId('app'),
      title: input.title.trim(),
      prompt: input.prompt,
      kind: input.kind,
      html: input.html,
      staffId: input.staffId ?? null,
      staffName: input.staffName ?? null,
      favorite: input.favorite ?? false,
      openCount: 0,
      createdAt: timestamp,
      updatedAt: timestamp,
    };
    await db.runAsync(
      `INSERT INTO mini_apps
        (id, title, prompt, kind, html, staff_id, staff_name, favorite, open_count, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?);`,
      app.id,
      app.title,
      app.prompt,
      app.kind,
      app.html,
      app.staffId,
      app.staffName,
      app.favorite ? 1 : 0,
      app.openCount,
      app.createdAt,
      app.updatedAt
    );
    return app;
  }

  async updateMiniApp(id: string, patch: MiniAppPatch): Promise<MiniApp | null> {
    const db = await this.handle();
    const current = await this.getMiniApp(id);
    if (!current) return null;
    const next: MiniApp = { ...current, ...patch, id: current.id, updatedAt: now() };
    await db.runAsync(
      'UPDATE mini_apps SET title = ?, favorite = ?, updated_at = ? WHERE id = ?;',
      next.title,
      next.favorite ? 1 : 0,
      next.updatedAt,
      id
    );
    return next;
  }

  async touchMiniApp(id: string): Promise<void> {
    const db = await this.handle();
    await db.runAsync(
      'UPDATE mini_apps SET open_count = open_count + 1, updated_at = ? WHERE id = ?;',
      now(),
      id
    );
  }

  async deleteMiniApp(id: string): Promise<void> {
    const db = await this.handle();
    await db.runAsync('DELETE FROM mini_apps WHERE id = ?;', id);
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
      await db.execAsync('DELETE FROM documents;');
      await db.execAsync('DELETE FROM mini_apps;');
      await db.execAsync('DELETE FROM audit_logs;');
      await db.execAsync('DELETE FROM settings;');
      await db.execAsync('DELETE FROM staff;');
    });
  }
}
