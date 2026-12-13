#!/usr/bin/env node
/** v5.4 구글 계정에 묶기 테스트: 카드 표시 조건, 백업 변환, 딥링크 파싱. */
const assert = require('node:assert');
const path = require('node:path');

const root = path.join(__dirname, '..', '.scratch');
const {
  AUTH_REDIRECT_URL,
  buildAccountBackup,
  googleAuthorizeUrl,
  parseAccountBackup,
  parseAuthRedirect,
  profilePatchFromBackup,
  shouldShowLinkPrompt,
} = require(path.join(root, 'account/model.js'));

let passed = 0;
function test(name, run) {
  run();
  passed += 1;
  console.log(`  ok - ${name}`);
}

const profile = {
  brandTitle: 'ABI',
  companyName: '모모네 빵집',
  ownerName: '사장님',
  industry: '베이커리',
  rules: '친절하게',
  tagline: '매일 아침 굽습니다',
  strengths: ['직접 굽습니다', ''],
  phone: '010-1234-5678',
  kakao: '',
  naver: '',
  booking: '',
  photoUri: 'file:///device/photo.jpg',
  tone: 'store',
};

test('묶기 카드는 링크 첫 생성 후에만, 한 번만 묻는다', () => {
  assert.equal(
    shouldShowLinkPrompt({ linked: false, dismissed: false, hasPublishedHomepage: true }),
    true
  );
  assert.equal(
    shouldShowLinkPrompt({ linked: true, dismissed: false, hasPublishedHomepage: true }),
    false
  );
  assert.equal(
    shouldShowLinkPrompt({ linked: false, dismissed: true, hasPublishedHomepage: true }),
    false
  );
  assert.equal(
    shouldShowLinkPrompt({ linked: false, dismissed: false, hasPublishedHomepage: false }),
    false
  );
});

test('백업 꾸러미에 가게 정보와 홈페이지 열쇠가 담긴다', () => {
  const backup = buildAccountBackup({
    profile,
    directorName: '민수',
    homepage: { slug: 'momo-bakery', url: 'https://example.com/momo', ownerToken: 'secret-token' },
    now: 123,
  });
  assert.equal(backup.version, 1);
  assert.equal(backup.savedAt, 123);
  assert.equal(backup.profile.companyName, '모모네 빵집');
  assert.deepEqual(backup.profile.strengths, ['직접 굽습니다']);
  assert.equal(backup.homepage.ownerToken, 'secret-token');
  assert.equal('photoUri' in backup.profile, false);
});

test('홈페이지가 없으면 homepage는 null', () => {
  const backup = buildAccountBackup({ profile, directorName: '', homepage: null });
  assert.equal(backup.homepage, null);
});

test('서버 꾸러미를 검증해서 복구 패치로 바꾼다', () => {
  const backup = buildAccountBackup({
    profile,
    directorName: '민수',
    homepage: { slug: 'momo', url: 'https://example.com', ownerToken: 'tok' },
  });
  const parsed = parseAccountBackup(JSON.parse(JSON.stringify(backup)));
  assert.ok(parsed);
  const patch = profilePatchFromBackup(parsed);
  assert.equal(patch.companyName, '모모네 빵집');
  assert.equal(patch.phone, '010-1234-5678');
  assert.equal(parsed.homepage.slug, 'momo');
});

test('모양이 틀린 꾸러미는 버린다', () => {
  assert.equal(parseAccountBackup(null), null);
  assert.equal(parseAccountBackup({ version: 2 }), null);
  assert.equal(parseAccountBackup('문자열'), null);
  const parsed = parseAccountBackup({ version: 1, profile: { tone: '이상한값' }, homepage: { slug: 1 } });
  assert.equal(parsed.profile.tone, 'store');
  assert.equal(parsed.homepage, null);
});

test('딥링크에서 토큰을 꺼낸다', () => {
  const url = `${AUTH_REDIRECT_URL}#access_token=aaa&refresh_token=bbb&expires_in=3600`;
  const parsed = parseAuthRedirect(url, 1000);
  assert.equal(parsed.tokens.accessToken, 'aaa');
  assert.equal(parsed.tokens.refreshToken, 'bbb');
  assert.equal(parsed.tokens.expiresAt, 1000 + 3600 * 1000);
});

test('취소·오류 딥링크는 오류로 돌려준다', () => {
  const parsed = parseAuthRedirect(`${AUTH_REDIRECT_URL}#error=access_denied`);
  assert.ok(parsed.error);
  const empty = parseAuthRedirect(AUTH_REDIRECT_URL);
  assert.ok(empty.error);
});

test('구글 로그인 주소에 앱 리다이렉트가 들어간다', () => {
  const url = googleAuthorizeUrl();
  assert.ok(url.includes('provider=google'));
  assert.ok(url.includes(encodeURIComponent(AUTH_REDIRECT_URL)));
});

console.log(`v5.4 account tests: ${passed} passed`);
