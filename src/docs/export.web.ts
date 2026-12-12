import type { ExportResult } from './export';
import { renderSalesCardHtml } from './salesTemplate';
import type { SalesCopy, SalesSiteInput } from './salesTemplate';

function withPrintFrame(html: string, title: string): Promise<void> {
  return new Promise((resolve) => {
    const frame = document.createElement('iframe');
    frame.setAttribute('title', title);
    frame.style.position = 'fixed';
    frame.style.right = '0';
    frame.style.bottom = '0';
    frame.style.width = '0';
    frame.style.height = '0';
    frame.style.border = '0';
    frame.onload = () => {
      try {
        frame.contentWindow?.focus();
        frame.contentWindow?.print();
      } finally {
        setTimeout(() => frame.remove(), 1000);
        resolve();
      }
    };
    document.body.appendChild(frame);
    frame.srcdoc = html;
  });
}

/** Browser: the print dialog is the PDF export (Save as PDF). */
export async function printHtml(html: string, title: string): Promise<ExportResult> {
  try {
    await withPrintFrame(html, title);
    return { ok: true, message: '인쇄 창을 열었습니다. PDF로 저장할 수 있습니다.' };
  } catch (caught) {
    return { ok: false, message: caught instanceof Error ? caught.message : '인쇄 창을 열지 못했습니다.' };
  }
}

export async function sharePdf(html: string, title: string): Promise<ExportResult> {
  return printHtml(html, title);
}

/** Browser: download the single .html file — it opens as a real page. */
export async function shareHtmlFile(
  html: string,
  fileName: string,
  _title: string
): Promise<ExportResult> {
  try {
    const safe =
      fileName
        .replace(/[\\/:*?"<>|\n\r]/g, ' ')
        .replace(/\s+/g, ' ')
        .trim()
        .slice(0, 40) || 'sales-site';
    const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = `${safe}.html`;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
    return { ok: true, message: `${safe}.html 파일로 저장했습니다.` };
  } catch (caught) {
    return {
      ok: false,
      message: caught instanceof Error ? caught.message : 'HTML 파일을 저장하지 못했습니다.',
    };
  }
}

/** Browser: share the PNG file when possible, otherwise download it. */
export async function sharePngDataUrl(
  dataUrl: string,
  fileName: string,
  title: string
): Promise<ExportResult> {
  try {
    if (!/^data:image\/png;base64,/.test(dataUrl)) {
      return { ok: false, message: '사진 카드를 만들지 못했습니다.' };
    }
    const safe =
      fileName
        .replace(/[\\/:*?"<>|\n\r]/g, ' ')
        .replace(/\s+/g, ' ')
        .trim()
        .slice(0, 40) || 'sales-card';
    const blob = await (await fetch(dataUrl)).blob();
    const file = new File([blob], `${safe}.png`, { type: 'image/png' });
    const nav = navigator as Navigator & {
      canShare?: (data: { files: File[] }) => boolean;
      share?: (data: { title?: string; files?: File[] }) => Promise<void>;
    };
    if (nav.canShare?.({ files: [file] }) && nav.share) {
      await nav.share({ title, files: [file] });
      return { ok: true, message: '사진 카드를 공유했습니다.' };
    }
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = `${safe}.png`;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
    return { ok: true, message: `${safe}.png 파일로 저장했습니다.` };
  } catch (caught) {
    return {
      ok: false,
      message: caught instanceof Error ? caught.message : '사진 카드를 공유하지 못했습니다.',
    };
  }
}

export async function shareSalesCardPdf(
  input: SalesSiteInput,
  copy: SalesCopy | undefined,
  title: string
): Promise<ExportResult> {
  return printHtml(renderSalesCardHtml(input, copy), title);
}

export async function shareText(text: string, title: string): Promise<ExportResult> {
  try {
    const nav = navigator as Navigator & { share?: (data: { title?: string; text?: string }) => Promise<void> };
    if (nav.share) {
      await nav.share({ title, text });
      return { ok: true, message: '공유 창을 열었습니다.' };
    }
    await navigator.clipboard.writeText(text);
    return { ok: true, message: '클립보드에 복사했습니다.' };
  } catch {
    return { ok: false, message: '공유하지 못했습니다.' };
  }
}
