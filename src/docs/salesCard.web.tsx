import { forwardRef, useImperativeHandle } from 'react';
import { sharePngDataUrl } from './export';
import type { ExportResult } from './export';
import { salesCardCanvasScript, salesCardData } from './salesTemplate';
import type { HomepageTheme, SalesCopy, SalesSiteInput } from './salesTemplate';
import type { SalesCardCaptureHandle } from './salesCard';

/**
 * 웹판 대표 이미지 카드 캡처 (발견 9).
 * 브라우저 캔버스를 바로 써서 PNG data URL을 만든다. 네이티브와 같은
 * SalesCardCaptureHandle을 제공하므로 UI 코드는 플랫폼을 몰라도 된다.
 */

export type { SalesCardCaptureHandle };

export const SalesCardCapture = forwardRef<SalesCardCaptureHandle>(
  function SalesCardCapture(_props, ref) {
    const capture = async (
      input: SalesSiteInput,
      copy?: SalesCopy,
      palette?: HomepageTheme
    ): Promise<string> => {
      const script = salesCardCanvasScript(salesCardData(input, copy, palette));
      // 스크립트는 우리 코드가 만든 캔버스 그리기 식이다 (입력값은 JSON으로만 들어간다).
      const dataUrl = new Function(`return ${script}`)() as unknown;
      if (typeof dataUrl !== 'string' || !dataUrl.startsWith('data:image/png')) {
        throw new Error('사진 카드를 만들지 못했습니다.');
      }
      return dataUrl;
    };

    useImperativeHandle(ref, () => ({
      capture,
      captureAndShare: async (input, copy): Promise<ExportResult> => {
        try {
          const dataUrl = await capture(input, copy);
          const name = input.businessName.trim() || '내 가게';
          return await sharePngDataUrl(dataUrl, `${name} 카드`, `${name} 대표 카드`);
        } catch (caught) {
          return {
            ok: false,
            message:
              caught instanceof Error ? caught.message : '사진 카드를 만들지 못했습니다.',
          };
        }
      },
    }));

    return null;
  }
);
