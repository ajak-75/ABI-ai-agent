#!/usr/bin/env node
/**
 * v5.7.1 — 홈 화면 다듬기.
 *
 * 사용자가 실제 폰으로 보고 지적했다: 아비 캐릭터가 너무 크고,
 * 맨 아래 아비 설명 줄은 필요 없다. 캐릭터는 132의 3분의 2인 88로 맞추고
 * 살랑살랑 움직임은 그대로 둔다. 설명은 홈에서만 빼고 온보딩은 그대로 둔다.
 */
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

const repo = path.join(__dirname, '..');

let passed = 0;
function test(name, run) {
  run();
  passed += 1;
  console.log(`  ok - ${name}`);
}

function read(rel) {
  return fs.readFileSync(path.join(repo, rel), 'utf8');
}

const home = read('src/ui/screens/HomeScreen.tsx');

test('홈 캐릭터 크기가 88이다 (132의 3분의 2)', () => {
  assert.ok(home.includes('<DirectorCharacter size={88}'));
  assert.ok(!home.includes('size={132}'));
});

test('홈 캐릭터 살랑살랑 움직임이 켜져 있다', () => {
  assert.ok(!home.includes('animated={false}'));
  const character = read('src/ui/components/DirectorCharacter.tsx');
  assert.ok(character.includes('animated = true'));
});

test('홈 맨 아래 아비 설명이 없다', () => {
  assert.ok(!home.includes('무뚝뚝해도 사랑으로 다 챙기는'));
  assert.ok(!home.includes('legacyHint'));
});

test('온보딩 아비 설명은 그대로 있다', () => {
  const onboarding = read('src/ui/screens/OnboardingScreen.tsx');
  assert.ok(onboarding.includes('아비는 무뚝뚝해도 사랑으로 다 챙기는 아빠 같은 본부장입니다.'));
});

test('버전이 5.7.6 / versionCode 25이다', () => {
  const app = JSON.parse(read('app.json'));
  assert.strictEqual(app.expo.version, '5.7.6');
  assert.strictEqual(app.expo.android.versionCode, 25);
  assert.strictEqual(JSON.parse(read('package.json')).version, '5.7.6');
  assert.strictEqual(JSON.parse(read('package-lock.json')).version, '5.7.6');
});

console.log(`v5.7.1 home-screen tests: ${passed} passed`);
