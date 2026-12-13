import * as FileSystem from 'expo-file-system/legacy';
import * as SMS from 'expo-sms';
import { Linking, Platform } from 'react-native';

import { homepageSmsMessage, normalizeSmsPhone, smsComposeUrl } from './model';

/**
 * 사진+링크 문자 보내기.
 *
 * 카카오는 전화번호만으로 보낼 수 없어서 문자가 길이다. expo-sms는
 * Android에서 기본 문자 앱으로 ACTION_SEND 인텐트를 보내는데, 이때
 * 받는 번호(address), 본문(sms_body), 사진(EXTRA_STREAM content URI)이
 * 함께 실린다. 사장님은 문자 화면에서 보내기만 누르면 된다.
 *
 * 한계: 문자 앱에 따라 받는 번호나 본문이 안 채워질 수 있다(기기·앱마다
 * 다름). 사진 첨부 자체가 실패하면 본문 링크만으로 다시 연다.
 */

export interface HomepageSmsResult {
  ok: boolean;
  /** 사진이 붙은 채로 문자 화면이 열렸는지. */
  withPhoto: boolean;
  message: string;
}

interface PreparedPhoto {
  contentUri: string;
  mimeType: string;
  filename: string;
}

function mimeForUri(uri: string): { mimeType: string; extension: string } {
  const ext = uri.split('?')[0]?.split('.').pop()?.toLowerCase();
  if (ext === 'png') return { mimeType: 'image/png', extension: 'png' };
  if (ext === 'webp') return { mimeType: 'image/webp', extension: 'webp' };
  return { mimeType: 'image/jpeg', extension: 'jpg' };
}

/**
 * 붙일 사진을 기기 안 파일로 준비하고 content URI로 바꾼다.
 * - data URL(자동 대표 카드): 캐시에 파일로 쓴다.
 * - 인터넷 주소(서버에 올라간 가게 사진): 캐시로 내려받는다.
 * - 기기 안 파일(고른 사진): 그대로 content URI로 바꾼다.
 * 실패하면 null — 사진 없이 링크만 보내는 길로 간다.
 */
async function preparePhoto(args: {
  photoUri?: string | null;
  photoUrl?: string | null;
  cardDataUrl?: string | null;
}): Promise<PreparedPhoto | null> {
  if (Platform.OS === 'web' || !FileSystem.cacheDirectory) return null;
  try {
    let localUri: string | null = null;
    let mimeType = 'image/jpeg';
    let extension = 'jpg';

    const dataUrl = args.cardDataUrl || (args.photoUri?.startsWith('data:image/') ? args.photoUri : null);
    if (dataUrl) {
      const match = dataUrl.match(/^data:(image\/[a-z]+);base64,(.+)$/);
      if (!match?.[1] || !match[2]) return null;
      mimeType = match[1];
      extension = mimeType === 'image/png' ? 'png' : mimeType === 'image/webp' ? 'webp' : 'jpg';
      localUri = `${FileSystem.cacheDirectory}abi-sms-photo.${extension}`;
      await FileSystem.writeAsStringAsync(localUri, match[2], {
        encoding: FileSystem.EncodingType.Base64,
      });
    } else if (args.photoUri && !/^https:\/\//i.test(args.photoUri)) {
      localUri = args.photoUri;
      ({ mimeType, extension } = mimeForUri(args.photoUri));
    } else if (args.photoUrl && /^https:\/\//i.test(args.photoUrl)) {
      ({ mimeType, extension } = mimeForUri(args.photoUrl));
      const target = `${FileSystem.cacheDirectory}abi-sms-photo.${extension}`;
      const downloaded = await FileSystem.downloadAsync(args.photoUrl, target);
      if (downloaded.status !== 200) return null;
      localUri = downloaded.uri;
    }

    if (!localUri) return null;
    const contentUri =
      Platform.OS === 'android'
        ? await FileSystem.getContentUriAsync(localUri)
        : localUri;
    return { contentUri, mimeType, filename: `가게사진.${extension}` };
  } catch {
    return null;
  }
}

/**
 * 문자 화면을 연다. 번호가 있으면 받는 칸에, 본문과 사진이 채워진 채로 열린다.
 * 번호가 없으면 빈 문자 화면이 열리고 사장님이 번호를 고른다.
 */
export async function sendHomepageSms(args: {
  phone?: string;
  businessName: string;
  url: string;
  reservation?: boolean;
  photoUri?: string | null;
  photoUrl?: string | null;
  /** 사진이 없을 때 쓰는 자동 대표 카드 PNG data URL. */
  cardDataUrl?: string | null;
}): Promise<HomepageSmsResult> {
  const body = homepageSmsMessage({
    businessName: args.businessName,
    url: args.url,
    reservation: args.reservation,
  });
  const phone = normalizeSmsPhone(args.phone ?? '');
  const addresses = phone ? [phone] : [];

  const photo = await preparePhoto(args);
  if (photo) {
    try {
      await SMS.sendSMSAsync(addresses, body, {
        attachments: {
          uri: photo.contentUri,
          mimeType: photo.mimeType,
          filename: photo.filename,
        },
      });
      return {
        ok: true,
        withPhoto: true,
        message: '사진이랑 홈페이지 주소를 채워뒀어요. 보내기만 누르세요.',
      };
    } catch {
      // 사진 첨부가 막히면 아래 링크만으로 다시 연다.
    }
  }

  try {
    await SMS.sendSMSAsync(addresses, body);
    return {
      ok: true,
      withPhoto: false,
      message: '홈페이지 주소를 채워뒀어요. 보내기만 누르세요.',
    };
  } catch {
    try {
      await Linking.openURL(smsComposeUrl(phone, body));
      return {
        ok: true,
        withPhoto: false,
        message: '홈페이지 주소를 채워뒀어요. 보내기만 누르세요.',
      };
    } catch {
      return {
        ok: false,
        withPhoto: false,
        message: '문자 화면을 열지 못했어요. 홈페이지 주소 복사하기로 보내주세요.',
      };
    }
  }
}
