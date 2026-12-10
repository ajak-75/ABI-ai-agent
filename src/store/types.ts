/**
 * ABI domain model — 1인 사업자의 AI 직원 사령부.
 *
 * Every record here is stored on the device only: expo-sqlite on Android,
 * a localStorage adapter in the web preview. Nothing is uploaded.
 */

export type StaffSkill =
  | 'margin_calc'
  | 'sns_copy'
  | 'phone_action'
  | 'cs_reply'
  | 'checklist'
  | 'web_search';

export const STAFF_SKILL_LABELS: Record<StaffSkill, string> = {
  margin_calc: '마진·원가 계산',
  sns_copy: 'SNS 문구',
  phone_action: '폰 실행',
  cs_reply: 'CS 답장',
  checklist: '체크리스트',
  web_search: '실시간 서치',
};

export interface Staff {
  id: string;
  name: string;
  role: string;
  emoji: string;
  color: string;
  /** Photo chosen from the phone gallery (persistent app file URI or data URI). */
  avatarUri: string | null;
  /** 해야 할 일 / 전담 업무 상세 */
  duties: string;
  /** 말투·성격 */
  tone: string;
  skills: StaffSkill[];
  isActive: boolean;
  createdAt: number;
  updatedAt: number;
}

export interface NewStaff {
  name: string;
  role: string;
  emoji?: string;
  color?: string;
  avatarUri?: string | null;
  duties: string;
  tone?: string;
  skills?: StaffSkill[];
  isActive?: boolean;
}

export type StaffPatch = Partial<Omit<Staff, 'id' | 'createdAt' | 'updatedAt'>>;

/** One conversation room: a single employee's office, or the meeting room. */
export interface Thread {
  id: string;
  staffId: string | null;
  kind: 'staff' | 'meeting';
  title: string;
  createdAt: number;
  updatedAt: number;
}

export type ChatRole = 'user' | 'assistant';

/** A source that was actually retrieved when the reply was generated. */
export interface SearchSource {
  title: string;
  snippet: string;
  url: string;
  source: string;
}

export interface SearchOutcome {
  query: string;
  status: 'ok' | 'empty' | 'blocked';
  sources: SearchSource[];
  note: string;
  checkedAt: number;
}

/** A phone action the user can fire from a bubble. */
export type ActionKind = 'calendar' | 'sms' | 'call' | 'search' | 'url';

export interface PhoneAction {
  kind: ActionKind;
  label: string;
  url: string;
}

export interface ChatMessage {
  id: string;
  threadId: string;
  role: ChatRole;
  content: string;
  staffId: string | null;
  staffName: string | null;
  staffEmoji: string | null;
  sources: SearchSource[];
  actions: PhoneAction[];
  createdAt: number;
}

export interface NewChatMessage {
  threadId: string;
  role: ChatRole;
  content: string;
  staffId?: string | null;
  staffName?: string | null;
  staffEmoji?: string | null;
  sources?: SearchSource[];
  actions?: PhoneAction[];
}

export type WorkTaskStatus = 'open' | 'done';

export interface WorkTask {
  id: string;
  staffId: string | null;
  staffName: string | null;
  title: string;
  detail: string | null;
  dueLabel: string | null;
  status: WorkTaskStatus;
  source: string;
  createdAt: number;
  updatedAt: number;
}

export interface NewWorkTask {
  staffId?: string | null;
  staffName?: string | null;
  title: string;
  detail?: string | null;
  dueLabel?: string | null;
  source?: string;
}

export interface CompanyProfile {
  brandTitle: string;
  companyName: string;
  ownerName: string;
  industry: string;
  rules: string;
}

export const DEFAULT_BRAND_TITLE = 'ABI';

/** The name shipped before v3.1; a stored copy is migrated to ABI. */
export const LEGACY_BRAND_TITLE = 'AbiCEO';

export const DEFAULT_COMPANY_PROFILE: CompanyProfile = {
  brandTitle: DEFAULT_BRAND_TITLE,
  companyName: '',
  ownerName: '',
  industry: '',
  rules: '',
};

export type BrainProvider = 'local' | 'groq' | 'gemini';

export const BRAIN_PROVIDER_LABELS: Record<BrainProvider, string> = {
  local: '내장 로컬 엔진 (0원·오프라인)',
  groq: 'Groq 무료 API',
  gemini: 'Google Gemini 무료 API',
};

export interface BrainSettings {
  provider: BrainProvider;
  /** Gemini의 Google Search Grounding 사용 여부 (Gemini일 때만 의미). */
  searchGrounding: boolean;
}

export const DEFAULT_BRAIN: BrainSettings = {
  provider: 'local',
  searchGrounding: true,
};

export interface AuditEntry {
  id: string;
  action: string;
  detail: string | null;
  createdAt: number;
}

/** Persistence contract. Two adapters implement it: SQLite and localStorage. */
export interface DataStore {
  init(): Promise<void>;

  listStaff(): Promise<Staff[]>;
  getStaff(id: string): Promise<Staff | null>;
  createStaff(input: NewStaff): Promise<Staff>;
  updateStaff(id: string, patch: StaffPatch): Promise<Staff | null>;
  deleteStaff(id: string): Promise<void>;
  countStaff(): Promise<number>;

  getOrCreateThread(staffId: string | null): Promise<Thread>;
  listThreads(): Promise<Thread[]>;
  listMessages(threadId: string, limit?: number): Promise<ChatMessage[]>;
  appendMessage(input: NewChatMessage): Promise<ChatMessage>;
  clearThread(threadId: string): Promise<void>;

  listTasks(): Promise<WorkTask[]>;
  createTask(input: NewWorkTask): Promise<WorkTask>;
  setTaskStatus(id: string, status: WorkTaskStatus): Promise<void>;
  deleteTask(id: string): Promise<void>;

  getSetting(key: string): Promise<string | null>;
  setSetting(key: string, value: string): Promise<void>;

  recordAudit(action: string, detail?: string | null): Promise<void>;
  listAudit(limit?: number): Promise<AuditEntry[]>;

  clearConversations(): Promise<void>;
  resetAll(): Promise<void>;
}

export const SETTING_KEYS = {
  brandTitle: 'brand_title',
  companyName: 'company_name',
  ownerName: 'owner_name',
  industry: 'industry',
  rules: 'company_rules',
  brainProvider: 'brain_provider',
  searchGrounding: 'search_grounding',
  seeded: 'staff_seeded_v1',
  /** '1' once the owner has finished the welcome screen. */
  onboardingDone: 'onboarding_done',
} as const;

/** How a brand-new owner starts: an empty desk, or the four-person starter team. */
export type StartMode = 'empty' | 'starter';

export const START_MODE_LABELS: Record<StartMode, string> = {
  empty: '직접 채용하며 시작하기',
  starter: '추천 스타터 팀으로 시작하기',
};
