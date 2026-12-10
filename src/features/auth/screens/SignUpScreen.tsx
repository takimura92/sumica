import { isAuthRetryableFetchError } from '@supabase/supabase-js';
import { useState } from 'react';
import { Text } from 'react-native';

import { supabase } from '../../../lib/supabase';
import { useAuth } from '../AuthProvider';
import { AuthForm, type Credentials } from '../components/AuthForm';
import { AuthScreenLayout } from '../components/AuthScreenLayout';

const CONNECTION_ERROR = '新規登録できませんでした。接続を確認して、もう一度お試しください。';

export function SignUpScreen() {
  const { runAuthAction } = useAuth();
  const [errorMessage, setErrorMessage] = useState('');
  const [needsConfirmation, setNeedsConfirmation] = useState(false);

  function handleSignUp(credentials: Credentials) {
    void runAuthAction(async () => {
      setErrorMessage('');
      if (!supabase) {
        setErrorMessage('現在新規登録を利用できません。');
        return;
      }

      try {
        const { data, error } = await supabase.auth.signUp(credentials);
        if (!error) {
          setNeedsConfirmation(!data.session);
        } else if (isAuthRetryableFetchError(error)) {
          setErrorMessage(CONNECTION_ERROR);
        } else if (error.code === 'weak_password') {
          setErrorMessage('要件を満たす、より強いパスワードを入力してください。');
        } else if (error.code === 'email_address_invalid' || error.code === 'validation_failed') {
          setErrorMessage('メールアドレスの形式を確認して、もう一度お試しください。');
        } else {
          setErrorMessage('新規登録できませんでした。入力内容を確認するか、時間をおいてもう一度お試しください。');
        }
      } catch {
        setErrorMessage(CONNECTION_ERROR);
      }
    });
  }

  return (
    <AuthScreenLayout title="新規登録" alternateHref="/signin" alternateLabel="ログインへ">
      {needsConfirmation ? (
        <Text accessibilityLiveRegion="polite" className="text-base text-text-primary">
          受信箱と迷惑メールを確認してください。確認メール内のリンクを開いたあと、入力したメールアドレスとパスワードでログインしてください。
        </Text>
      ) : (
        <AuthForm
          passwordAutoComplete="new-password"
          submitLabel="新規登録"
          submittingLabel="登録中…"
          errorMessage={errorMessage}
          onClearError={() => setErrorMessage('')}
          onSubmit={handleSignUp}
        />
      )}
    </AuthScreenLayout>
  );
}
