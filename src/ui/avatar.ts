import { Directory, File, Paths } from 'expo-file-system';
import * as ImagePicker from 'expo-image-picker';
import { Platform } from 'react-native';

/** Where native profile photos live: app-private documents, safe from cache wipes. */
const AVATAR_FOLDER = 'avatars';

export type AvatarPickOutcome =
  | { status: 'picked'; uri: string }
  | { status: 'canceled' }
  | { status: 'denied'; message: string }
  | { status: 'failed'; message: string };

function extensionFor(uri: string, mimeType?: string): string {
  const fromMime = mimeType?.startsWith('image/') ? mimeType.slice('image/'.length) : '';
  if (fromMime && /^[a-z0-9]+$/i.test(fromMime)) return fromMime === 'jpeg' ? 'jpg' : fromMime.toLowerCase();
  const match = /\.([a-z0-9]+)(?:\?|$)/i.exec(uri);
  return match?.[1]?.toLowerCase() ?? 'jpg';
}

/**
 * Opens the phone's photo library and returns a URI that survives an app
 * restart: a private file in the app's documents folder on Android/iOS, and a
 * data URI on the web preview (a blob: URL would vanish on reload).
 */
export async function pickAvatarFromPhotoLibrary(): Promise<AvatarPickOutcome> {
  try {
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      return { status: 'denied', message: '사진첩 접근을 허용해야 프로필 사진을 고를 수 있습니다.' };
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.6,
      base64: Platform.OS === 'web',
    });

    if (result.canceled || !result.assets || result.assets.length === 0) {
      return { status: 'canceled' };
    }

    const asset = result.assets[0];

    if (Platform.OS === 'web') {
      const uri = asset.base64
        ? `data:${asset.mimeType ?? 'image/jpeg'};base64,${asset.base64}`
        : asset.uri;
      return { status: 'picked', uri };
    }

    const folder = new Directory(Paths.document, AVATAR_FOLDER);
    if (!folder.exists) {
      folder.create({ intermediates: true, idempotent: true });
    }
    const target = new File(folder, `avatar-${Date.now()}.${extensionFor(asset.uri, asset.mimeType)}`);
    const source = new File(asset.uri);
    await source.copy(target);
    return { status: 'picked', uri: target.uri };
  } catch (caught) {
    return {
      status: 'failed',
      message: caught instanceof Error ? caught.message : '사진을 가져오지 못했습니다.',
    };
  }
}

/** Removes a profile photo file this app saved (web data URIs hold nothing to delete). */
export async function removeAvatarFile(uri: string | null | undefined): Promise<void> {
  if (!uri || Platform.OS === 'web') return;
  if (!uri.includes(`/${AVATAR_FOLDER}/`)) return;
  try {
    const file = new File(uri);
    if (file.exists) file.delete();
  } catch {
    // A missing or already-removed file is not an error for the caller.
  }
}
