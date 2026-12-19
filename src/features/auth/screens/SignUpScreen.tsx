import { isAuthRetryableFetchError } from '@supabase/supabase-js';
import { useState } from 'react';

import { supabase } from '../../../lib/supabase';
import { useAuth } from '../AuthProvider';
import { AuthForm, type Credentials } from '../components/AuthForm';
import { AuthScreenLayout } from '../components/AuthScreenLayout';

const CONNECTION_ERROR = '新規登録できませんでした。接続を確認して、もう一度お試しください。';

export function SignUpScreen() {
  const { runAuthAction } = useAuth();
  const [errorMessage, setErrorMessage] = useState('');

  function handleSignUp(credentials: Credentials) {
    void runAuthAction(async () => {
      setErrorMessage('');
      if (!supabase) {
        setErrorMessage('現在新規登録を利用できません。');
        return;
      }

      try {
        const { data, error } = await supabase.auth.signUp({
          ...credentials,
          options: { data: { onboarding_region_pending: true, onboarding_tutorial_pending: true } },
        });
        if (!error) {
          if (!data.session) setErrorMessage('登録を完了できませんでした。ログインをお試しください。');
        } else if (error.code === 'user_already_exists' || error.code === 'email_exists') {
          setErrorMessage('このメールアドレスで登録済みです。ログインまたはパスワード再設定をお試しください。');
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
      <AuthForm
        passwordAutoComplete="new-password"
        submitLabel="新規登録"
        errorMessage={errorMessage}
        onClearError={() => setErrorMessage('')}
        onSubmit={handleSignUp}
      />
    </AuthScreenLayout>
  );
}
