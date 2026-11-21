import { AuthScreenLayout } from '../components/AuthScreenLayout';

export function SignInScreen() {
  return (
    <AuthScreenLayout title="ログイン" alternateHref="/signup" alternateLabel="新規登録へ" />
  );
}
