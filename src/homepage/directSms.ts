import { requireOptionalNativeModule } from 'expo';
import { PermissionsAndroid, Platform } from 'react-native';

import { directSmsFailureMessage, homepageSmsMessage, normalizeSmsPhone } from './model';

/**
 * 문자 바로 보내기.
 *
 * 예약 손님 번호로 버튼만 누르면 문자가 바로 가게 한다(사용자 결정).
 * Android 문자 보내기 권한(SEND_SMS)을 처음 한 번만 묻고, 허용하면
 * 로컬 네이티브 모듈(modules/abi-direct-sms)이 SmsManager로 글자 문자를
 * 바로 보낸다. 사진 붙은 문자(MMS)는 바로 보내지 않는다 — 사진까지
 * 보내려면 기존 문자 화면 방식(sendHomepageSms)을 쓴다.
 *
 * 허용을 안 하거나 발송이 실패하면 이유를 쉬운 말로 알리고,
 * 부르는 쪽이 문자 화면 방식으로 폴백한다.
 */

interface AbiDirectSmsNativeModule {
  sendTextAsync(phone: string, body: string): Promise<void>;
}

const nativeModule =
  Platform.OS === 'android'
    ? requireOptionalNativeModule<AbiDirectSmsNativeModule>('AbiDirectSms')
    : null;

export interface DirectSmsResult {
  ok: boolean;
  /** true면 기존 문자 화면 방식으로 이어서 보내면 된다. */
  fallback: boolean;
  message: string;
}

function errorCode(caught: unknown): string {
  if (caught && typeof caught === 'object' && 'code' in caught) {
    return String((caught as { code?: unknown }).code ?? '');
  }
  return '';
}

export async function sendHomepageSmsDirect(args: {
  phone: string;
  businessName: string;
  url: string;
  reservation?: boolean;
}): Promise<DirectSmsResult> {
  const phone = normalizeSmsPhone(args.phone);
  if (!phone) {
    return { ok: false, fallback: true, message: '손님 번호가 없어요.' };
  }
  if (Platform.OS !== 'android' || !nativeModule) {
    return {
      ok: false,
      fallback: true,
      message: directSmsFailureMessage('sms_unavailable'),
    };
  }

  const permission = PermissionsAndroid.PERMISSIONS.SEND_SMS;
  let granted = await PermissionsAndroid.check(permission);
  if (!granted) {
    const result = await PermissionsAndroid.request(permission, {
      title: '문자 보내기 허용',
      message:
        '손님 예약 번호로 홈페이지 링크 문자를 바로 보내려면 한 번만 허용해주세요.',
      buttonPositive: '허용',
      buttonNegative: '안 할게요',
    });
    granted = result === PermissionsAndroid.RESULTS.GRANTED;
  }
  if (!granted) {
    return {
      ok: false,
      fallback: true,
      message: directSmsFailureMessage('sms_permission_denied'),
    };
  }

  const body = homepageSmsMessage({
    businessName: args.businessName,
    url: args.url,
    reservation: args.reservation,
  });
  try {
    await nativeModule.sendTextAsync(phone, body);
    return { ok: true, fallback: false, message: '문자 보냈어요.' };
  } catch (caught) {
    return {
      ok: false,
      fallback: true,
      message: directSmsFailureMessage(errorCode(caught)),
    };
  }
}
