import * as FileSystem from 'expo-file-system/legacy';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import { Share } from 'react-native';
import { renderSalesCardHtml } from './salesTemplate';
import type { SalesCopy, SalesSiteInput } from './salesTemplate';

/**
 * 공유 방식 메모 (발견 9): expo-sharing의 shareAsync는 파일 1개만 넘긴다.
 * 사진(PNG)과 HTML을 한 번에 보내는 다중 파일 공유는 현재 의존성으로 안 되므로
 * UI는 버튼을 분리한다 — [사진 카드 공유] / [HTML 파일 공유].
 * PNG 생성은 salesCard.tsx의 SalesCardCapture(숨은 WebView 캔버스)가 맡고,
 * 여기서는 만들어진 PNG를 파일로 써서 공유한다.
 */

function safeFileName(fileName: string, fallback: string): string {
  return (
    fileName
      .replace(/[\\/:*?"<>|\n\r]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 40) || fallback
  );
}

export interface ExportResult {
  ok: boolean;
  message: string;
}

/** Android/iOS: open the system print sheet (also “Save as PDF”). */
export async function printHtml(html: string, title: string): Promise<ExportResult> {
  try {
    await Print.printAsync({ html });
    return { ok: true, message: '인쇄 창을 열었습니다.' };
  } catch (caught) {
    return {
      ok: false,
      message: caught instanceof Error ? caught.message : '인쇄 창을 열지 못했습니다.',
    };
  }
}

/** Android/iOS: render a real PDF file, then hand it to the share sheet. */
export async function sharePdf(html: string, title: string): Promise<ExportResult> {
  try {
    const { uri } = await Print.printToFileAsync({ html, base64: false });
    if (!(await Sharing.isAvailableAsync())) {
      return { ok: false, message: '이 기기에서는 공유 기능을 사용할 수 없습니다.' };
    }
    await Sharing.shareAsync(uri, {
      mimeType: 'application/pdf',
      dialogTitle: title,
      UTI: 'com.adobe.pdf',
    });
    return { ok: true, message: 'PDF를 공유했습니다.' };
  } catch (caught) {
    return {
      ok: false,
      message: caught instanceof Error ? caught.message : 'PDF를 만들지 못했습니다.',
    };
  }
}

/**
 * Writes the real .html file to the app cache and hands it to the Android
 * share sheet, so the owner can send it to 카카오톡 · 드라이브 · 메일 or save it
 * to Files. Returns false early when sharing is not available on the device.
 */
export async function shareHtmlFile(
  html: string,
  fileName: string,
  title: string
): Promise<ExportResult> {
  try {
    if (!FileSystem.cacheDirectory) {
      return { ok: false, message: '이 기기의 저장 공간을 열지 못했습니다.' };
    }
    if (!(await Sharing.isAvailableAsync())) {
      return { ok: false, message: '이 기기에서는 공유 기능을 사용할 수 없습니다.' };
    }
    const safe = safeFileName(fileName, 'sales-site');
    // Korean shop names stay as they are, so the file arrives in 카카오톡 with
    // the name the owner recognises ("다정 요가 클래스.html").
    const uri = `${FileSystem.cacheDirectory}${safe}.html`;
    await FileSystem.writeAsStringAsync(uri, html, {
      encoding: FileSystem.EncodingType.UTF8,
    });
    await Sharing.shareAsync(uri, {
      mimeType: 'text/html',
      dialogTitle: title,
      UTI: 'public.html',
    });
    return { ok: true, message: 'HTML 파일을 공유 창으로 넘겼습니다.' };
  } catch (caught) {
    return {
      ok: false,
      message: caught instanceof Error ? caught.message : 'HTML 파일을 만들지 못했습니다.',
    };
  }
}

/**
 * 대표 이미지 카드 PNG(data URL)를 파일로 써서 사진으로 공유한다.
 * data URL은 SalesCardCapture.capture()가 만든다. 카톡에서는 사진으로 도착한다.
 */
export async function sharePngDataUrl(
  dataUrl: string,
  fileName: string,
  title: string
): Promise<ExportResult> {
  try {
    const match = dataUrl.match(/^data:image\/png;base64,(.+)$/);
    if (!match?.[1]) {
      return { ok: false, message: '사진 카드를 만들지 못했습니다.' };
    }
    if (!FileSystem.cacheDirectory) {
      return { ok: false, message: '이 기기의 저장 공간을 열지 못했습니다.' };
    }
    if (!(await Sharing.isAvailableAsync())) {
      return { ok: false, message: '이 기기에서는 공유 기능을 사용할 수 없습니다.' };
    }
    const safe = safeFileName(fileName, 'sales-card');
    const uri = `${FileSystem.cacheDirectory}${safe}.png`;
    await FileSystem.writeAsStringAsync(uri, match[1], {
      encoding: FileSystem.EncodingType.Base64,
    });
    await Sharing.shareAsync(uri, {
      mimeType: 'image/png',
      dialogTitle: title,
      UTI: 'public.png',
    });
    return { ok: true, message: '사진 카드를 공유 창으로 넘겼습니다.' };
  } catch (caught) {
    return {
      ok: false,
      message: caught instanceof Error ? caught.message : '사진 카드를 공유하지 못했습니다.',
    };
  }
}

/**
 * PNG 캡처가 실패할 때의 폴백: 대표 카드를 PDF로 공유한다.
 * (expo-print는 HTML→PDF만 되고 PNG는 만들지 못한다.)
 */
export async function shareSalesCardPdf(
  input: SalesSiteInput,
  copy: SalesCopy | undefined,
  title: string
): Promise<ExportResult> {
  return sharePdf(renderSalesCardHtml(input, copy), title);
}

export async function shareText(text: string, title: string): Promise<ExportResult> {
  try {
    await Share.share({ message: text, title });
    return { ok: true, message: '공유 창을 열었습니다.' };
  } catch {
    return { ok: false, message: '공유하지 못했습니다.' };
  }
}
