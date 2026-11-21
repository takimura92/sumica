import { AuthScreenLayout } from '../components/AuthScreenLayout';

export function SignUpScreen() {
  return (
    <AuthScreenLayout title="新規登録" alternateHref="/signin" alternateLabel="ログインへ" />
  );
}
