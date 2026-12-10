import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import { Share } from 'react-native';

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

export async function shareText(text: string, title: string): Promise<ExportResult> {
  try {
    await Share.share({ message: text, title });
    return { ok: true, message: '공유 창을 열었습니다.' };
  } catch {
    return { ok: false, message: '공유하지 못했습니다.' };
  }
}
