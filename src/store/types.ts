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

/**
 * `document` is not a phone action: it opens a saved document inside ABI.
 * `url` then carries the document id instead of a link.
 */
export type CheatActionKind = ActionKind | 'document' | 'miniapp';

export interface PhoneAction {
  kind: CheatActionKind;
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

/* ------------------------------------------------------------------ *
 * 문서·제작 스튜디오 + 문서 보관함 (v4.0)
 * ------------------------------------------------------------------ */

/**
 * Office paperwork, marketing deliverables and the v4.1 one-page sales site
 * share one vault. `sales_page` also carries its 4 builder fields in `meta`,
 * so a saved site can be reopened, edited and rebuilt.
 */
export type DocumentKind =
  | 'quote'
  | 'purchase_order'
  | 'statement'
  | 'contract'
  | 'business_plan'
  | 'minutes'
  | 'proposal'
  | 'detail_page'
  | 'card_news'
  | 'deck'
  | 'sales_page';

export const DOCUMENT_KIND_LABELS: Record<DocumentKind, string> = {
  quote: '견적서',
  purchase_order: '발주서',
  statement: '거래명세표',
  contract: '계약서',
  business_plan: '사업계획서',
  minutes: '회의록',
  proposal: '제안서',
  detail_page: '상세페이지',
  card_news: '카드뉴스',
  deck: 'PPT 발표자료',
  sales_page: '1페이지 영업 사이트',
};

/** Short label used on chips and list rows. */
export const DOCUMENT_KIND_SHORT: Record<DocumentKind, string> = {
  quote: '견적',
  purchase_order: '발주',
  statement: '명세',
  contract: '계약',
  business_plan: '사업계획',
  minutes: '회의록',
  proposal: '제안',
  detail_page: '상세페이지',
  card_news: '카드뉴스',
  deck: 'PPT',
  sales_page: '영업',
};

export type DocumentGroup = 'office' | 'marketing';

export interface DocumentGroupInfo {
  id: DocumentGroup;
  label: string;
  caption: string;
  kinds: DocumentKind[];
}

export const DOCUMENT_GROUPS: DocumentGroupInfo[] = [
  {
    id: 'office',
    label: '회사 서류',
    caption: '견적·발주·계약·계획·회의록·제안',
    kinds: ['quote', 'purchase_order', 'statement', 'contract', 'business_plan', 'minutes', 'proposal'],
  },
  {
    id: 'marketing',
    label: '판매·발표물',
    caption: '상세페이지·카드뉴스·PPT',
    kinds: ['detail_page', 'card_news', 'deck'],
  },
];

export function isMarketingKind(kind: DocumentKind): boolean {
  return kind === 'detail_page' || kind === 'card_news' || kind === 'deck';
}

/** 업종 톤 — the four voices the 1-page sales site can speak in. */
export type SalesTone = 'store' | 'teacher' | 'b2b' | 'pro';

/**
 * 대표 사진 모드 — v7.0: 딱 두 가지다.
 *   'none'   글자형(기본값) — 사진 없이 타이포그래피만
 *   'upload' 사장님 본인 사진 올리기형
 * 예전 값('custom' → upload, 'stock' → none)은 읽을 때 normalizePhotoMode 로 바꾼다.
 * 업종 기본 사진(주식 사진)은 없다 — 'stock' 은 어떤 경우에도 글자형으로 처리한다.
 */
export type SalesPhotoMode = 'upload' | 'none';

export function normalizePhotoMode(raw: string | null | undefined): SalesPhotoMode {
  return raw === 'upload' || raw === 'custom' ? 'upload' : 'none';
}

/** v6.2.1 — 02 화면의 '예약 가능?' 원터치 칩. 비어 있으면(미선택) 예약 안내를 숨긴다. */
export type SalesReserveChoice = 'yes' | 'no';
/** v6.2.1 — 02 화면의 '주차 가능?' 원터치 칩. 비어 있으면(미선택) 주차 안내를 숨긴다. */
export type SalesParkingChoice = 'yes' | 'no' | 'paid';

export const SALES_TONE_LABELS: Record<SalesTone, string> = {
  store: '베이커리·음식',
  pro: '뷰티·살롱',
  teacher: '부티크·공방',
  b2b: '서비스·전문직',
};

export const SALES_TONE_HINTS: Record<SalesTone, string> = {
  store: '동네 손님이 전화·예약으로 바로 오게',
  teacher: '수업·프로그램을 차분하게 소개',
  b2b: '거래처가 신뢰할 수 있게 일과 강점을 정리',
  pro: '상담으로 이어지는 전문적인 첫 페이지',
};

/** Structured values captured in the composer; kept with the document. */
export interface DocumentMeta {
  topic: string;
  client?: string;
  amount?: number | null;
  quantity?: number | null;
  taxIncluded?: boolean;
  contractType?: 'nda' | 'service';
  audience?: string;
  notes?: string;
  slides?: number;
  cards?: number;
  generatedBy?: 'local' | 'auto' | 'groq' | 'gemini';

  /* 1페이지 영업 사이트 (v4.1) — enough to reopen and rebuild it. */
  businessName?: string;
  tagline?: string;
  strengths?: string[];
  phone?: string;
  /** 영업시간 (v5.9.8) — 예: 매일 08:00–20:00 · 월요일 휴무 */
  hours?: string;
  /** v6.0 — 02 화면 '더 적기'의 업종 · 주소 · 대표 메뉴 */
  kind?: string;
  address?: string;
  menu?: string;
  kakao?: string;
  naver?: string;
  booking?: string;
  tone?: SalesTone;
  /** v6.2.1 — 예약 가능? · 주차 가능? · 사장님이 직접 적은 한 줄 자주 묻는 안내 */
  reserve?: SalesReserveChoice;
  parking?: SalesParkingChoice;
  extraFaq?: string;
  /** v7.1 — 5문답에서 사장님이 직접 적은 FAQ(최대 3) · 건너뛴 항목 표시(지어내지 않는다) */
  faqItems?: Array<{ q: string; a: string }>;
  skipMenu?: boolean;
  skipStrengths?: boolean;
  skipFaq?: boolean;

  /* 실제 발급 링크와 발송 키트 (v4.2) */
  /** 손님에게 보이는 진짜 https 주소 */
  siteUrl?: string;
  /** 호스팅 쪽 짧은 id — 같은 주소를 고칠 때 쓴다 */
  hostId?: string;
  /** 첫 발급 때만 오는 수정 키 (해시로만 서버에 저장) */
  hostKey?: string;
  /** 내용이 바뀌어 링크를 다시 올려야 함 */
  needsPublish?: boolean;
  publishedAt?: number;
  /** 이 값이 바뀌면 카톡 미리보기 이미지를 다시 올린다 */
  coverStamp?: string;
  /** 손님 문자·카톡용 인사말 */
  greeting?: string;
  greetingSource?: 'local' | 'auto';
  /** 광고페이지에 실제로 들어간 문구 — 인사말·카드를 다시 만들 때 쓴다 */
  salesCopy?: {
    headline: string;
    tagline: string;
    intro: string;
    strengths: Array<{ title: string; body: string }>;
    closing: string;
  };
  /** 가게 대표 사진 (data URL) — 있으면 홍보 카드 상단에 들어간다 */
  photo?: string;
  /** v7.0 — 대표 사진 모드. 'upload' 사장님 사진 / 'none' 글자형 */
  photoMode?: SalesPhotoMode;
  /** 첫 화면 1→2→3→4 진행 표시 — 02 인사말+링크를 실제로 복사·보냈을 때 */
  sharedAt?: number;
  /** 03 SNS 글을 만들었을 때 */
  snsAt?: number;
  /** 04 고객 답장을 만들었을 때 */
  replyAt?: number;
}

export interface VaultDocument {
  id: string;
  kind: DocumentKind;
  title: string;
  /** Plain text — what 복사 puts on the clipboard. */
  text: string;
  /** Print-ready / interactive HTML — what the viewer shows. */
  html: string;
  staffId: string | null;
  staffName: string | null;
  meta: DocumentMeta;
  favorite: boolean;
  createdAt: number;
  updatedAt: number;
}

export interface NewVaultDocument {
  kind: DocumentKind;
  title: string;
  text: string;
  html: string;
  staffId?: string | null;
  staffName?: string | null;
  meta: DocumentMeta;
  favorite?: boolean;
}

export type DocumentPatch = Partial<
  Pick<VaultDocument, 'title' | 'favorite' | 'html' | 'text' | 'meta'>
>;

/* ------------------------------------------------------------------ *
 * 나만의 미니앱 (v4.0)
 * ------------------------------------------------------------------ */

export type MiniAppKind = 'margin_calc' | 'ledger' | 'checklist' | 'quote_calc' | 'board' | 'custom';

export const MINI_APP_KIND_LABELS: Record<MiniAppKind, string> = {
  margin_calc: '마진 계산기',
  ledger: '매출·가계 장부',
  checklist: '소싱 검수표',
  quote_calc: '견적 계산기',
  board: '할 일 보드',
  custom: '맞춤 도구',
};

export interface MiniApp {
  id: string;
  title: string;
  /** The sentence the owner typed when they made it. */
  prompt: string;
  kind: MiniAppKind;
  /** Standalone HTML + JS; runs in a WebView (iframe on web). */
  html: string;
  staffId: string | null;
  staffName: string | null;
  favorite: boolean;
  openCount: number;
  createdAt: number;
  updatedAt: number;
}

export interface NewMiniApp {
  title: string;
  prompt: string;
  kind: MiniAppKind;
  html: string;
  staffId?: string | null;
  staffName?: string | null;
  favorite?: boolean;
}

export type MiniAppPatch = Partial<Pick<MiniApp, 'title' | 'favorite'>>;

/** Ready-made mini-app templates offered above the prompt box. */
export interface MiniAppTemplate {
  id: string;
  title: string;
  caption: string;
  prompt: string;
  kind: MiniAppKind;
}

export const MINI_APP_TEMPLATES: MiniAppTemplate[] = [
  {
    id: 'margin_calc',
    title: '마진·원가 계산기',
    caption: '도매가·배송비·수수료를 넣으면 순익과 마진율',
    prompt: '마진 계산기 만들어줘. 도매가, 배송비, 판매가, 수수료율을 넣으면 순수익과 마진율이 나오게.',
    kind: 'margin_calc',
  },
  {
    id: 'ledger',
    title: '일일 매출·가계 장부',
    caption: '날짜별 매출과 지출을 기록하고 합계 확인',
    prompt: '일일 매출 기록장 만들어줘. 날짜, 항목, 매출, 지출을 적으면 오늘 합계가 나오게.',
    kind: 'ledger',
  },
  {
    id: 'checklist',
    title: '소싱 검수표',
    caption: '최저가 마진·부피·반품률·인증을 체크',
    prompt: '소싱 체크리스트 만들어줘. 최저가 마진, 부피·무게, 반품률, AS, 인증, 공급 안정성을 점검하게.',
    kind: 'checklist',
  },
  {
    id: 'quote_calc',
    title: '견적 계산기',
    caption: '품목·수량·단가로 공급가·부가세·합계',
    prompt: '견적 계산기 만들어줘. 품목, 수량, 단가를 여러 줄 넣으면 공급가액, 부가세, 합계가 나오게.',
    kind: 'quote_calc',
  },
];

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

export type BrainProvider = 'auto' | 'local' | 'groq' | 'gemini';

export const BRAIN_PROVIDER_LABELS: Record<BrainProvider, string> = {
  auto: '기본 AI 두뇌 (자동 연결 · 키 없음)',
  local: '내장 로컬 엔진 (오프라인)',
  groq: 'Groq (고급 · 내 키)',
  gemini: 'Google Gemini (고급 · 내 키)',
};

/** Shown in settings without ever asking the owner for a key. */
export const AUTO_BRAIN_LABEL = '기본 AI 두뇌 자동 연결됨';

export interface BrainSettings {
  provider: BrainProvider;
  /** Gemini의 Google Search Grounding 사용 여부 (Gemini일 때만 의미). */
  searchGrounding: boolean;
}

export const DEFAULT_BRAIN: BrainSettings = {
  provider: 'auto',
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

  listDocuments(kind?: DocumentKind): Promise<VaultDocument[]>;
  getDocument(id: string): Promise<VaultDocument | null>;
  createDocument(input: NewVaultDocument): Promise<VaultDocument>;
  updateDocument(id: string, patch: DocumentPatch): Promise<VaultDocument | null>;
  deleteDocument(id: string): Promise<void>;

  listMiniApps(): Promise<MiniApp[]>;
  getMiniApp(id: string): Promise<MiniApp | null>;
  createMiniApp(input: NewMiniApp): Promise<MiniApp>;
  updateMiniApp(id: string, patch: MiniAppPatch): Promise<MiniApp | null>;
  touchMiniApp(id: string): Promise<void>;
  deleteMiniApp(id: string): Promise<void>;

  getSetting(key: string): Promise<string | null>;
  setSetting(key: string, value: string): Promise<void>;

  recordAudit(action: string, detail?: string | null): Promise<void>;
  listAudit(limit?: number): Promise<AuditEntry[]>;

  clearConversations(): Promise<void>;
  resetAll(): Promise<void>;
}

export const SETTING_KEYS = {
  /** '1' once the old local-only default has been moved to the keyless brain. */
  brainAutoMigrated: 'brain_auto_migrated_v1',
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
  /** 14일 무료 체험 시계의 첫 실행 시각(ms) — 이 기기에만 저장(v5.9.8). */
  trialStartAt: 'trial_start_at',
} as const;

/** How a brand-new owner starts: an empty desk, or the four-person starter team. */
export type StartMode = 'empty' | 'starter';

export const START_MODE_LABELS: Record<StartMode, string> = {
  empty: '직접 채용하며 시작하기',
  starter: '추천 스타터 팀으로 시작하기',
};
