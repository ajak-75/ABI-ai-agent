import type { ExportResult } from './export';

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
