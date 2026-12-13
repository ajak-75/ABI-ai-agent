/**
 * ABI domain model — 한 가게, 한 회사의 영업 본부장.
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
  | 'sales_page'
  /** SNS 글 한 편 (영업 본부장 개편). */
  | 'sns_post'
  /** 고객 문의에 보낼 답장 한 개 (영업 본부장 개편). */
  | 'cs_reply';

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
  sales_page: '한장 홈페이지',
  sns_post: 'SNS 글',
  cs_reply: '고객 답장',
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
  sns_post: 'SNS',
  cs_reply: '답장',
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
  return kind === 'detail_page' || kind === 'card_news' || kind === 'deck' || kind === 'sns_post';
}

/** 업종 톤 — the four voices the 1-page sales site can speak in. */
export type SalesTone = 'store' | 'teacher' | 'b2b' | 'pro';

export const SALES_TONE_LABELS: Record<SalesTone, string> = {
  store: '매장·음식점',
  teacher: '강사·클래스',
  b2b: '영업·B2B',
  pro: '전문직·서비스',
};

export const SALES_TONE_HINTS: Record<SalesTone, string> = {
  store: '동네 손님이 전화·예약으로 바로 오게',
  teacher: '수업·프로그램을 차분하게 소개',
  b2b: '거래처가 신뢰할 수 있게 일과 강점을 정리',
  pro: '상담으로 이어지는 전문적인 첫 페이지',
};

/** SNS 글 종류 칩 — 홈 "SNS 글 쓰기" 흐름에서 고른다. */
export type SnsPostKind = 'new_product' | 'event' | 'daily' | 'review';

export const SNS_POST_KIND_LABELS: Record<SnsPostKind, string> = {
  new_product: '신상품',
  event: '행사',
  daily: '일상',
  review: '후기',
};

/** 고객 답장 상황 칩 — 홈 "고객 답장 쓰기" 흐름에서 고른다. */
export type CsReplySituation = 'delivery' | 'exchange_refund' | 'price' | 'booking';

export const CS_REPLY_SITUATION_LABELS: Record<CsReplySituation, string> = {
  delivery: '배송',
  exchange_refund: '교환·환불',
  price: '가격 문의',
  booking: '예약',
};

/** Structured values captured in the composer; kept with the document. */
export interface SalesCopyMeta {
  headline: string;
  tagline: string;
  intro: string;
  strengths: Array<{ title: string; body: string }>;
  closing: string;
}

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
  kakao?: string;
  naver?: string;
  booking?: string;
  tone?: SalesTone;
  /** 대표 사진의 기기 안 주소. 웹에서는 data URL일 수 있다. */
  photoUri?: string;
  /** 히어로 방식. auto면 본부장이 만든 디자인 카드, photo면 사장님 사진. */
  heroMode?: 'auto' | 'photo';
  /** 서버에 올린 대표 사진 주소. */
  photoUrl?: string;
  /** AI가 다듬은 홈페이지 문구. 링크를 다시 만들 때 그대로 쓴다. */
  salesCopy?: SalesCopyMeta;
  /** 게시된 홈페이지 주소 조각과 전체 링크. */
  publishedSlug?: string;
  publishedUrl?: string;
  publishedAt?: number;

  /* SNS 글 (sns_post) — 무엇을 알리는 글인지. topic에 알릴 내용을 담는다. */
  snsKind?: SnsPostKind;

  /* 고객 답장 (cs_reply) — 상황과 고객이 보낸 문의 원문. */
  csSituation?: CsReplySituation;
  inquiry?: string;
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

/**
 * 가게 정보 — 한 번 입력하면 영업 사이트·SNS 글·고객 답장·견적서가
 * 모두 재사용한다. 저장은 settings key-value 키 추가만으로 한다
 * (테이블 변경 없음). 연락처(phone/kakao/naver/booking)는 기기 안에서
 * 템플릿에만 끼워 넣고, AI 게이트웨이 프롬프트에는 보내지 않는다.
 */
export interface CompanyProfile {
  brandTitle: string;
  /** 가게 이름 (영업 사이트 상호와 같은 값으로 통일). */
  companyName: string;
  ownerName: string;
  industry: string;
  rules: string;
  /** 한 줄 소개. */
  tagline: string;
  /** 강점 (보통 3가지). settings에는 JSON 배열 문자열로 저장한다. */
  strengths: string[];
  /** 연락처 — 전화번호. */
  phone: string;
  /** 연락처 — 카카오톡 채널/오픈채팅 링크 또는 ID. */
  kakao: string;
  /** 연락처 — 네이버 플레이스/스마트스토어 등 링크. */
  naver: string;
  /** 연락처 — 예약 링크. */
  booking: string;
  /** 대표 사진의 기기 안 주소. 홈페이지 만들 때 한 번 고르면 기억한다. */
  photoUri: string;
  /** 업종 톤 (영업 사이트 meta의 tone과 같은 값). */
  tone: SalesTone;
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
  tagline: '',
  strengths: [],
  phone: '',
  kakao: '',
  naver: '',
  booking: '',
  photoUri: '',
  tone: 'store',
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
  /** 가게 정보 확장 (영업 본부장 개편) — 한 줄 소개. */
  tagline: 'company_tagline',
  /** 가게 강점 — JSON 배열 문자열 (예: '["강점1","강점2"]'). */
  strengths: 'company_strengths',
  /** 연락처 — 전화번호. */
  phone: 'company_phone',
  /** 연락처 — 카카오톡 채널/오픈채팅. */
  kakao: 'company_kakao',
  /** 연락처 — 네이버 링크. */
  naver: 'company_naver',
  /** 연락처 — 예약 링크. */
  booking: 'company_booking',
  /** 업종 톤 — SalesTone 값 ('store' | 'teacher' | 'b2b' | 'pro'). */
  tone: 'company_tone',
  brainProvider: 'brain_provider',
  searchGrounding: 'search_grounding',
  seeded: 'staff_seeded_v1',
  /** '1' once the owner has finished the welcome screen. */
  onboardingDone: 'onboarding_done',
  /** 영업 본부장인 staff 행의 id. 이름이 바뀌어도 본부장을 잃지 않는다. */
  directorStaffId: 'director_staff_id',
  /** 사장님이 직접 붙인 본부장 이름. 행이 사라져도 같은 이름으로 다시 출근한다. */
  directorName: 'director_name',
  /** 홈페이지 대표 사진의 기기 안 주소. */
  photoUri: 'company_photo_uri',
  /** '1' once the legacy starter row has been checked for the director rename. */
  directorMigrated: 'director_migrated_v1',
  /** '1' once the latest sales site meta has been copied into empty shop fields. */
  profileSalesMetaImported: 'profile_sales_meta_imported_v1',
  /** '1'이면 구글 계정 묶기 카드를 다시 조르지 않는다(내 가게에서만 가능). */
  accountLinkDismissed: 'account_link_dismissed_v1',
  /** 묶은 구글 계정 이메일 표시용. 세션 자체는 SecureStore에 둔다. */
  accountLinkedEmail: 'account_linked_email',
} as const;

/**
 * @deprecated 영업 본부장 개편으로 시작 방식 선택이 사라졌다. 기존 호출
 * 호환을 위해 타입만 남긴다 — completeOnboarding은 mode를 무시하고
 * 본부장 한 명으로 시작한다.
 */
export type StartMode = 'empty' | 'starter';

export const START_MODE_LABELS: Record<StartMode, string> = {
  empty: '직접 채용하며 시작하기',
  starter: '추천 스타터 팀으로 시작하기',
};
