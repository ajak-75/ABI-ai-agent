import type {
  AuditEntry,
  ChatMessage,
  DataStore,
  DocumentKind,
  DocumentPatch,
  MiniApp,
  MiniAppPatch,
  NewChatMessage,
  NewMiniApp,
  NewStaff,
  NewVaultDocument,
  NewWorkTask,
  Staff,
  StaffPatch,
  Thread,
  VaultDocument,
  WorkTask,
  WorkTaskStatus,
} from './types';
import { newId, now } from './id';

const STORAGE_KEY = 'abiceo.store.v1';

interface WebState {
  staff: Staff[];
  threads: Thread[];
  messages: ChatMessage[];
  tasks: WorkTask[];
  documents: VaultDocument[];
  miniApps: MiniApp[];
  settings: Record<string, string>;
  audit: AuditEntry[];
}

function emptyState(): WebState {
  return {
    staff: [],
    threads: [],
    messages: [],
    tasks: [],
    documents: [],
    miniApps: [],
    settings: {},
    audit: [],
  };
}

function readStorage(): WebState | null {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return null;
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<WebState>;
    return {
      staff: parsed.staff ?? [],
      threads: parsed.threads ?? [],
      messages: parsed.messages ?? [],
      tasks: parsed.tasks ?? [],
      documents: parsed.documents ?? [],
      miniApps: parsed.miniApps ?? [],
      settings: parsed.settings ?? {},
      audit: parsed.audit ?? [],
    };
  } catch {
    return null;
  }
}

/**
 * Web preview adapter.
 *
 * expo-sqlite's async API is not available in a plain browser bundle, so the
 * web build keeps the exact same domain model in localStorage (persistent
 * across reloads) and falls back to memory when storage is blocked. Android
 * builds always use SqliteStore.
 */
export class WebStore implements DataStore {
  private state: WebState = readStorage() ?? emptyState();

  async init(): Promise<void> {
    this.persist();
  }

  private persist(): void {
    try {
      if (typeof window === 'undefined' || !window.localStorage) return;
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(this.state));
    } catch {
      // Storage may be full or blocked (private mode); the in-memory state
      // keeps the session working.
    }
  }

  async listStaff(): Promise<Staff[]> {
    return [...this.state.staff].sort((a, b) => {
      if (a.isActive !== b.isActive) return a.isActive ? -1 : 1;
      return a.createdAt - b.createdAt;
    });
  }

  async getStaff(id: string): Promise<Staff | null> {
    return this.state.staff.find((staff) => staff.id === id) ?? null;
  }

  async createStaff(input: NewStaff): Promise<Staff> {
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
    this.state.staff.push(staff);
    this.persist();
    return staff;
  }

  async updateStaff(id: string, patch: StaffPatch): Promise<Staff | null> {
    const index = this.state.staff.findIndex((staff) => staff.id === id);
    if (index < 0) return null;
    const current = this.state.staff[index];
    const next: Staff = { ...current, ...patch, id, createdAt: current.createdAt, updatedAt: now() };
    this.state.staff[index] = next;
    this.persist();
    return next;
  }

  async deleteStaff(id: string): Promise<void> {
    this.state.staff = this.state.staff.filter((staff) => staff.id !== id);
    this.state.threads = this.state.threads.filter((thread) => thread.staffId !== id);
    this.persist();
  }

  async countStaff(): Promise<number> {
    return this.state.staff.length;
  }

  async getOrCreateThread(staffId: string | null): Promise<Thread> {
    const kind = staffId ? 'staff' : 'meeting';
    const existing = this.state.threads.find((thread) =>
      staffId ? thread.kind === 'staff' && thread.staffId === staffId : thread.kind === 'meeting'
    );
    if (existing) return existing;

    const timestamp = now();
    const thread: Thread = {
      id: newId('thr'),
      staffId,
      kind,
      title: staffId ? '업무실' : '전체 회의',
      createdAt: timestamp,
      updatedAt: timestamp,
    };
    this.state.threads.push(thread);
    this.persist();
    return thread;
  }

  async listThreads(): Promise<Thread[]> {
    return [...this.state.threads].sort((a, b) => b.updatedAt - a.updatedAt);
  }

  async listMessages(threadId: string, limit = 200): Promise<ChatMessage[]> {
    return this.state.messages
      .filter((message) => message.threadId === threadId)
      .sort((a, b) => a.createdAt - b.createdAt)
      .slice(-limit);
  }

  async appendMessage(input: NewChatMessage): Promise<ChatMessage> {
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
    this.state.messages.push(message);
    const thread = this.state.threads.find((item) => item.id === input.threadId);
    if (thread) thread.updatedAt = message.createdAt;
    this.persist();
    return message;
  }

  async clearThread(threadId: string): Promise<void> {
    this.state.messages = this.state.messages.filter((message) => message.threadId !== threadId);
    this.persist();
  }

  async listTasks(): Promise<WorkTask[]> {
    return [...this.state.tasks].sort((a, b) => {
      if (a.status !== b.status) return a.status === 'open' ? -1 : 1;
      return b.createdAt - a.createdAt;
    });
  }

  async createTask(input: NewWorkTask): Promise<WorkTask> {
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
    this.state.tasks.push(task);
    this.persist();
    return task;
  }

  async setTaskStatus(id: string, status: WorkTaskStatus): Promise<void> {
    const task = this.state.tasks.find((item) => item.id === id);
    if (task) {
      task.status = status;
      task.updatedAt = now();
      this.persist();
    }
  }

  async deleteTask(id: string): Promise<void> {
    this.state.tasks = this.state.tasks.filter((task) => task.id !== id);
    this.persist();
  }

  async listDocuments(kind?: DocumentKind): Promise<VaultDocument[]> {
    return this.state.documents
      .filter((document) => (kind ? document.kind === kind : true))
      .sort((a, b) => {
        if (a.favorite !== b.favorite) return a.favorite ? -1 : 1;
        return b.createdAt - a.createdAt;
      })
      .slice(0, 300);
  }

  async getDocument(id: string): Promise<VaultDocument | null> {
    return this.state.documents.find((document) => document.id === id) ?? null;
  }

  async createDocument(input: NewVaultDocument): Promise<VaultDocument> {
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
    this.state.documents.unshift(document);
    this.persist();
    return document;
  }

  async updateDocument(id: string, patch: DocumentPatch): Promise<VaultDocument | null> {
    const index = this.state.documents.findIndex((document) => document.id === id);
    if (index < 0) return null;
    const current = this.state.documents[index];
    const next: VaultDocument = { ...current, ...patch, id, updatedAt: now() };
    this.state.documents[index] = next;
    this.persist();
    return next;
  }

  async deleteDocument(id: string): Promise<void> {
    this.state.documents = this.state.documents.filter((document) => document.id !== id);
    this.persist();
  }

  async listMiniApps(): Promise<MiniApp[]> {
    return [...this.state.miniApps].sort((a, b) => {
      if (a.favorite !== b.favorite) return a.favorite ? -1 : 1;
      return b.updatedAt - a.updatedAt;
    });
  }

  async getMiniApp(id: string): Promise<MiniApp | null> {
    return this.state.miniApps.find((app) => app.id === id) ?? null;
  }

  async createMiniApp(input: NewMiniApp): Promise<MiniApp> {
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
    this.state.miniApps.unshift(app);
    this.persist();
    return app;
  }

  async updateMiniApp(id: string, patch: MiniAppPatch): Promise<MiniApp | null> {
    const index = this.state.miniApps.findIndex((app) => app.id === id);
    if (index < 0) return null;
    const current = this.state.miniApps[index];
    const next: MiniApp = { ...current, ...patch, id, updatedAt: now() };
    this.state.miniApps[index] = next;
    this.persist();
    return next;
  }

  async touchMiniApp(id: string): Promise<void> {
    const app = this.state.miniApps.find((item) => item.id === id);
    if (app) {
      app.openCount += 1;
      app.updatedAt = now();
      this.persist();
    }
  }

  async deleteMiniApp(id: string): Promise<void> {
    this.state.miniApps = this.state.miniApps.filter((app) => app.id !== id);
    this.persist();
  }

  async getSetting(key: string): Promise<string | null> {
    return this.state.settings[key] ?? null;
  }

  async setSetting(key: string, value: string): Promise<void> {
    this.state.settings[key] = value;
    this.persist();
  }

  async recordAudit(action: string, detail?: string | null): Promise<void> {
    this.state.audit.unshift({
      id: newId('audit'),
      action,
      detail: detail ?? null,
      createdAt: now(),
    });
    this.state.audit = this.state.audit.slice(0, 300);
    this.persist();
  }

  async listAudit(limit = 50): Promise<AuditEntry[]> {
    return this.state.audit.slice(0, limit);
  }

  async clearConversations(): Promise<void> {
    this.state.messages = [];
    this.persist();
  }

  async resetAll(): Promise<void> {
    this.state = emptyState();
    this.persist();
  }
}
