import * as FileSystem from 'expo-file-system/legacy';
import { Platform } from 'react-native';

function extensionForMime(mimeType?: string | null): string {
  if (mimeType === 'image/png') return 'png';
  if (mimeType === 'image/webp') return 'webp';
  return 'jpg';
}

/**
 * 고른 사진을 앱 안에 복사해 둔다. 다음에 열어도 같은 사진을 쓸 수 있다.
 * 웹에서는 data URL을 그대로 돌려준다.
 */
export async function keepHomepagePhoto(args: {
  uri: string;
  base64?: string | null;
  mimeType?: string | null;
}): Promise<string> {
  if (Platform.OS === 'web') {
    if (args.base64) {
      return `data:${args.mimeType || 'image/jpeg'};base64,${args.base64}`;
    }
    return args.uri;
  }
  if (!FileSystem.documentDirectory) return args.uri;
  const target = `${FileSystem.documentDirectory}abi-home-photo-${Date.now()}.${extensionForMime(args.mimeType)}`;
  await FileSystem.copyAsync({ from: args.uri, to: target });
  return target;
}

/** 게시할 때 사진을 data URL로 읽는다. 이미 data URL이면 그대로 쓴다. */
export async function homepagePhotoDataUrl(
  photoUri?: string | null,
  knownBase64?: string | null,
  mimeType?: string | null
): Promise<string | null> {
  if (knownBase64) return `data:${mimeType || 'image/jpeg'};base64,${knownBase64}`;
  if (!photoUri) return null;
  if (photoUri.startsWith('data:image/')) return photoUri;
  if (/^https:\/\//i.test(photoUri)) return null;
  try {
    const base64 = await FileSystem.readAsStringAsync(photoUri, {
      encoding: FileSystem.EncodingType.Base64,
    });
    const ext = photoUri.split('.').pop()?.toLowerCase();
    const type = ext === 'png' ? 'image/png' : ext === 'webp' ? 'image/webp' : 'image/jpeg';
    return `data:${type};base64,${base64}`;
  } catch {
    return null;
  }
}
