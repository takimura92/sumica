import { isAuthRetryableFetchError } from '@supabase/supabase-js';
import { useState } from 'react';

import { supabase } from '../../../lib/supabase';
import { useAuth } from '../AuthProvider';
import { AuthForm, type Credentials } from '../components/AuthForm';
import { AuthScreenLayout } from '../components/AuthScreenLayout';

const CONNECTION_ERROR = 'ログインできませんでした。接続を確認して、もう一度お試しください。';

export function SignInScreen() {
  const { runAuthAction } = useAuth();
  const [errorMessage, setErrorMessage] = useState('');

  function handleSignIn(credentials: Credentials) {
    void runAuthAction(async () => {
      setErrorMessage('');
      if (!supabase) {
        setErrorMessage('現在ログインを利用できません。');
        return;
      }

      try {
        const { error } = await supabase.auth.signInWithPassword(credentials);
        if (!error) return;

        if (error.code === 'invalid_credentials') {
          setErrorMessage('メールアドレスとパスワードを確認して、もう一度お試しください。');
        } else if (error.code === 'email_not_confirmed') {
          setErrorMessage('受信箱と迷惑メールを確認し、メール内のリンクを開いてから再度ログインしてください。');
        } else if (isAuthRetryableFetchError(error)) {
          setErrorMessage(CONNECTION_ERROR);
        } else {
          setErrorMessage('ログインできませんでした。時間をおいてもう一度お試しください。');
        }
      } catch {
        setErrorMessage(CONNECTION_ERROR);
      }
    });
  }

  return (
    <AuthScreenLayout title="ログイン" alternateHref="/signup" alternateLabel="新規登録へ">
      <AuthForm
        passwordAutoComplete="current-password"
        submitLabel="ログイン"
        submittingLabel="ログイン中…"
        errorMessage={errorMessage}
        onClearError={() => setErrorMessage('')}
        onSubmit={handleSignIn}
      />
    </AuthScreenLayout>
  );
}
