/**
 * ABI v6.1 — 대표 사진 자동 리사이즈·압축 규칙 (pure module).
 *
 * 요즘 폰 사진(1200만 화소 이상)은 그대로 base64로 넣으면 몇 MB가 되어
 * `MAX_INLINE_PHOTO`(620KB)를 조용히 넘고 페이지에서 빠진다. 그래서 사진을
 * 고르거나 찍으면 항상 이 단계를 따른다:
 *
 *   1) 긴 변 ≤ 1200px · JPEG 화질 0.78
 *   2) data URL이 아직 580KB를 넘으면 → 긴 변 ≤ 960px · 화질 0.68
 *   3) 그래도 넘으면 → 긴 변 ≤ 800px · 화질 0.6
 *   4) 그래도 넘으면 → 기본 사진(stock)으로 조용히 대체
 *
 * 기기(ImageManipulator)를 부르는 부분은 화면(SalesFlowStepTwo)에 있고,
 * 여기에는 숫자와 계산만 둬서 오프라인 테스트가 같은 규칙을 검증한다.
 */

/** 900KB HTML 한도 안에서 인라인할 수 있는 사진 data URL 최대 길이. */
export const MAX_INLINE_PHOTO = 620_000;

/** 이 길이를 넘으면 다음(더 작은) 단계로 한 번 더 줄여 본다. */
export const PHOTO_RETRY_TARGET = 580_000;

export interface PhotoResizeStep {
  /** 긴 변의 최대 픽셀 */
  maxSide: number;
  /** JPEG 압축 화질 0~1 */
  quality: number;
}

export const PHOTO_RESIZE_STEPS: readonly PhotoResizeStep[] = Object.freeze([
  { maxSide: 1200, quality: 0.78 },
  { maxSide: 960, quality: 0.68 },
  { maxSide: 800, quality: 0.6 },
]);

/**
 * 긴 변이 maxSide보다 길 때만 비율을 유지해 줄인 크기를 돌려준다.
 * 이미 maxSide 이하이면 null(리사이즈 없이 압축만).
 */
export function fitLongestSide(
  width: number,
  height: number,
  maxSide: number
): { width: number; height: number } | null {
  const w = Math.round(width);
  const h = Math.round(height);
  if (!Number.isFinite(w) || !Number.isFinite(h) || w <= 0 || h <= 0) return null;
  const longest = Math.max(w, h);
  if (longest <= maxSide) return null;
  const scale = maxSide / longest;
  return { width: Math.max(1, Math.round(w * scale)), height: Math.max(1, Math.round(h * scale)) };
}

/** ImageManipulator.saveAsync({ base64: true, format: JPEG }) 결과 → data URL. */
export function jpegDataUrl(base64: string): string {
  return `data:image/jpeg;base64,${base64}`;
}

/** data URL이 페이지에 인라인해도 되는 모양·크기인가. */
export function isPhotoWithinLimit(dataUrl: string, limit: number = MAX_INLINE_PHOTO): boolean {
  return (
    typeof dataUrl === 'string' &&
    /^data:image\/(?:png|jpe?g|webp);base64,/i.test(dataUrl) &&
    dataUrl.length <= limit
  );
}

/** 이번 단계 결과가 아직 크면 다음(더 작은) 단계로 다시 시도해야 하는가. */
export function shouldRetryPhoto(
  dataUrlLength: number,
  stepIndex: number,
  target: number = PHOTO_RETRY_TARGET
): boolean {
  return dataUrlLength > target && stepIndex + 1 < PHOTO_RESIZE_STEPS.length;
}
