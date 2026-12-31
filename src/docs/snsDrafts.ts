/**
 * SNS 초안 3종 (순수 모듈, v7.1).
 *
 * 1페이지 5문답에서 사장님이 실제로 적은 답(상호·강점·대표 상품·영업시간·전화·링크)만으로
 * 당근 · 인스타그램 · 네이버 플레이스/블로그에 올릴 글 초안을 한 번에 만든다.
 * 건너뛴 항목은 비어 있는 대로 두고, 없는 가격·메뉴·영업시간을 지어내지 않는다.
 */

import type { SalesTone } from '../store/types';
import { localSnsPost } from './snsCopy';
import type { ShopFacts, SnsChannel } from './snsCopy';

export type SnsDraftChannel = 'danggeun' | 'instagram' | 'naver';

/** 초안을 만드는 세 곳 — 대표님 확정 순서(2026-12-31). */
export const SNS_DRAFT_CHANNELS: SnsDraftChannel[] = ['danggeun', 'instagram', 'naver'];

export const SNS_DRAFT_LABELS: Record<SnsDraftChannel, string> = {
  danggeun: '당근 동네소식',
  instagram: '인스타그램',
  naver: '네이버 플레이스·블로그',
};

export const SNS_DRAFT_HINTS: Record<SnsDraftChannel, string> = {
  danggeun: '이웃에게 말 걸듯 친근하게, 해시태그 없이',
  instagram: '차분한 존댓말 + 해시태그 2~3개 (링크는 첫 댓글에)',
  naver: '가게 소식 공지처럼 단정하게, 링크·문의 안내까지',
};

/** 사장님이 실제로 알려 준 사실만 담는다(모르는 칸은 비운다). */
export interface SnsDraftFacts {
  businessName: string;
  tagline: string;
  strengths: string[];
  phone: string;
  url: string | null;
  hours?: string;
  tone?: SalesTone;
  /** 1페이지 2/5 에서 적은 대표 상품(이름·가격). 없으면 undefined. */
  products?: string[];
}

export interface SnsDraft {
  channel: SnsDraftChannel;
  label: string;
  hint: string;
  text: string;
}

/** 초안 3종 생성 — topic 은 '오늘 알릴 내용' 한 줄(비어도 가게 소개로 쓴다). */
export function buildSnsDrafts(facts: SnsDraftFacts | null, topic = ''): SnsDraft[] {
  // 광고페이지(1페이지)가 아직 없으면 초안도 없다 — 빈 상호로 글을 지어내지 않는다.
  if (!facts || !(facts.businessName ?? '').trim()) return [];
  const shop: ShopFacts | null = {
        businessName: (facts.businessName ?? '').trim(),
        tagline: (facts.tagline ?? '').trim(),
        strengths: (facts.strengths ?? []).map((s) => s.trim()).filter(Boolean),
        phone: (facts.phone ?? '').trim(),
        url: facts.url ?? null,
        hours: facts.hours ?? '',
        tone: facts.tone,
        ...(facts.products && facts.products.length > 0 ? { products: facts.products } : {}),
      };
  const line = (topic ?? '').trim();
  return SNS_DRAFT_CHANNELS.map((channel) => ({
    channel,
    label: SNS_DRAFT_LABELS[channel],
    hint: SNS_DRAFT_HINTS[channel],
    text: localSnsPost({ channel: channel as SnsChannel, topic: line, shop }),
  }));
}
