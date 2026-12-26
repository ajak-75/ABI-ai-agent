import * as FileSystem from 'expo-file-system/legacy';
import * as MediaLibrary from 'expo-media-library';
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
    const safe = fileName
      .replace(/[\\/:*?"<>|\n\r]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 40) || 'sales-site';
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

function safeFileName(fileName: string, fallback: string): string {
  return (
    fileName
      .replace(/[\\/:*?"<>|\n\r]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 40) || fallback
  );
}

/** "data:image/jpeg;base64,…" → a real .jpg file in the app cache. */
async function writeImageFile(dataUrl: string, fileName: string): Promise<string | null> {
  if (!FileSystem.cacheDirectory) return null;
  const match = dataUrl.match(/^data:image\/(?:jpeg|jpg|png);base64,(.+)$/);
  if (!match) return null;
  const uri = `${FileSystem.cacheDirectory}${safeFileName(fileName, 'abi-card')}.jpg`;
  await FileSystem.writeAsStringAsync(uri, match[1], {
    encoding: FileSystem.EncodingType.Base64,
  });
  return uri;
}

/** 홍보 카드 이미지를 카톡·문자·드라이브로 넘긴다 (실제 이미지 파일). */
export async function shareImage(
  dataUrl: string,
  fileName: string,
  title: string
): Promise<ExportResult> {
  try {
    const uri = await writeImageFile(dataUrl, fileName);
    if (!uri) return { ok: false, message: '이미지를 만들지 못했습니다.' };
    if (!(await Sharing.isAvailableAsync())) {
      return { ok: false, message: '이 기기에서는 공유 기능을 사용할 수 없습니다.' };
    }
    await Sharing.shareAsync(uri, { mimeType: 'image/jpeg', dialogTitle: title });
    return { ok: true, message: '홍보 카드를 공유 창으로 넘겼습니다.' };
  } catch (caught) {
    return {
      ok: false,
      message: caught instanceof Error ? caught.message : '이미지를 공유하지 못했습니다.',
    };
  }
}

/** 홍보 카드 이미지를 휴대폰 사진첩에 저장한다. */
export async function saveImage(dataUrl: string, fileName: string): Promise<ExportResult> {
  try {
    const uri = await writeImageFile(dataUrl, fileName);
    if (!uri) return { ok: false, message: '이미지를 만들지 못했습니다.' };
    const permission = await MediaLibrary.requestPermissionsAsync();
    if (!permission.granted) {
      return { ok: false, message: '사진첩에 저장하려면 사진 접근을 허용해 주세요.' };
    }
    await MediaLibrary.saveToLibraryAsync(uri);
    return { ok: true, message: '홍보 카드를 사진첩에 저장했습니다.' };
  } catch (caught) {
    return {
      ok: false,
      message: caught instanceof Error ? caught.message : '사진첩에 저장하지 못했습니다.',
    };
  }
}

export async function shareText(text: string, title: string): Promise<ExportResult> {
  try {
    // v6.1.1 — 안드로이드에서 content.title은 EXTRA_SUBJECT로 들어가고, 카카오톡이
    // 본문 앞에 "상호 - "를 붙여 보낸다. 받는 사람에겐 제목이 필요 없으니
    // 공유 창 제목(dialogTitle)으로만 넘긴다.
    await Share.share({ message: text }, { dialogTitle: title });
    return { ok: true, message: '공유 창을 열었습니다.' };
  } catch {
    return { ok: false, message: '공유하지 못했습니다.' };
  }
}
