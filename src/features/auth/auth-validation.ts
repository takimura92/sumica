export const MIN_PASSWORD_LENGTH = 8;

export function isValidEmail(email: string) {
  const [local, domain, extra] = email.trim().split('@');
  if (extra !== undefined || !domain || !/^[^\s@.<>(),;:"\\]+(?:\.[^\s@.<>(),;:"\\]+)*$/.test(local)) return false;
  const labels = domain.split('.');
  return labels.length > 1 && labels.every(label => /^[\p{L}\p{N}](?:[\p{L}\p{M}\p{N}-]*[\p{L}\p{M}\p{N}])?$/u.test(label));
}

export type RecoveryLink =
  | { kind: 'session'; accessToken: string; refreshToken: string }
  | { kind: 'token'; tokenHash: string }
  | { kind: 'invalid' };

export function parseRecoveryLink(url: string): RecoveryLink | null {
  try {
    const parsed = new URL(url);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return null;
    const fragment = new URLSearchParams(parsed.hash.slice(1));
    const get = (key: string) => fragment.get(key) ?? parsed.searchParams.get(key);
    const type = get('type');
    if (type !== 'recovery') {
      return get('error_code') === 'otp_expired' ? { kind: 'invalid' } : null;
    }
    const accessToken = get('access_token');
    const refreshToken = get('refresh_token');
    const tokenHash = get('token_hash');
    if (accessToken && refreshToken) return { kind: 'session', accessToken, refreshToken };
    if (tokenHash) return { kind: 'token', tokenHash };
    return { kind: 'invalid' };
  } catch {
    return null;
  }
}

export function isRecoverySessionMissing(error: { name?: string; code?: string }) {
  return error.name === 'AuthSessionMissingError'
    || error.code === 'session_not_found' || error.code === 'refresh_token_not_found' || error.code === 'bad_jwt';
}

// Only old registration confirmation callbacks may establish a normal session.
export function isLegacyConfirmationCallback(url: URL, params: Record<string, string> = {
  ...Object.fromEntries(url.searchParams),
  ...Object.fromEntries(new URLSearchParams(url.hash.slice(1))),
}): boolean {
  if (url.protocol !== 'https:' && url.protocol !== 'http:') return false;
  const types = [...url.searchParams.getAll('type'), ...new URLSearchParams(url.hash.slice(1)).getAll('type')];
  return types.length > 0 && types.every(type => type === 'signup' || type === 'email')
    && (params.type === 'signup' || params.type === 'email')
    && !!params.access_token && !!params.refresh_token
    && !params.error && !params.error_code && !params.code;
}

export function passwordUpdateErrorMessage(code?: string) {
  if (code === 'same_password') return '現在のパスワードと同じです。異なるパスワードを入力してください。';
  if (code === 'weak_password') return 'パスワードが安全性の条件を満たしていません。8文字以上の、より強いパスワードを入力してください。';
  return '変更できませんでした。時間をおいてもう一度お試しください。';
}
