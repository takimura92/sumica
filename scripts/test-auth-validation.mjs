import assert from 'node:assert/strict';
import test from 'node:test';
import { isRecoverySessionMissing, isValidEmail, MIN_PASSWORD_LENGTH, parseRecoveryLink, passwordUpdateErrorMessage, shouldSignOutAfterRecovery } from '../src/features/auth/auth-validation.ts';

test('メールアドレスの形式を判定する', () => {
  for (const email of ['user@example.com', ' user+tag@sub.example.jp ', 'a.b@example.com', 'user@例え.jp', 'user@xn--r8jz45g.jp']) {
    assert.equal(isValidEmail(email), true, email);
  }
  for (const email of ['', 'abc', 'user@', 'user@example', 'a..b@example.com', 'a@-example.com', 'a@exam ple.com']) {
    assert.equal(isValidEmail(email), false, email);
  }
  assert.equal(MIN_PASSWORD_LENGTH, 8);
});

test('ルートに届く旧形式のパスワード再設定リンクから一時セッションを取得する', () => {
  assert.deepEqual(parseRecoveryLink('http://localhost:8081/#access_token=access&refresh_token=refresh&type=recovery'),
    { kind: 'session', accessToken: 'access', refreshToken: 'refresh' });
  assert.equal(parseRecoveryLink('sumica://reset-password#type=recovery&access_token=a&refresh_token=r'), null);
});

test('再設定以外のURLや不完全なリンクを認証として扱わない', () => {
  assert.equal(parseRecoveryLink('http://localhost:8081/#access_token=a&refresh_token=b&type=signup'), null);
  assert.equal(parseRecoveryLink('http://localhost:8081/'), null);
  assert.deepEqual(parseRecoveryLink('http://localhost:8081/#type=recovery&access_token=a'), { kind: 'invalid' });
  assert.deepEqual(parseRecoveryLink('http://localhost:8081/#error_code=otp_expired'), { kind: 'invalid' });
  assert.deepEqual(parseRecoveryLink('https://sumica.example/reset-password?token_hash=hash&type=recovery'), { kind: 'token', tokenHash: 'hash' });
  assert.equal(parseRecoveryLink('sumica://reset-password?token_hash=hash&type=recovery'), null);
});

test('パスワード再設定で現在のパスワードと同じ場合を強度不足と区別する', () => {
  assert.match(passwordUpdateErrorMessage('same_password'), /現在のパスワードと同じ/);
  assert.match(passwordUpdateErrorMessage('weak_password'), /安全性の条件/);
  assert.doesNotMatch(passwordUpdateErrorMessage('weak_password'), /現在のパスワードと同じ/);
});

test('セッション消失エラーはコードのないAuthSessionMissingErrorも判定する', () => {
  assert.equal(isRecoverySessionMissing({ name: 'AuthSessionMissingError' }), true);
  assert.equal(isRecoverySessionMissing({ code: 'refresh_token_not_found' }), true);
  assert.equal(isRecoverySessionMissing({ code: 'same_password' }), false);
});

test('通常セッションは再設定完了かつ同じアカウントの場合だけ終了する', () => {
  assert.equal(shouldSignOutAfterRecovery(true, 'a', 'a'), true);
  assert.equal(shouldSignOutAfterRecovery(false, 'a', 'a'), false);
  assert.equal(shouldSignOutAfterRecovery(true, 'a', 'b'), false);
  assert.equal(shouldSignOutAfterRecovery(true, null, 'a'), false);
  assert.equal(shouldSignOutAfterRecovery(true, 'a', undefined), false);
});
