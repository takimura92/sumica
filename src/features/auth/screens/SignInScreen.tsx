import { isAuthRetryableFetchError } from '@supabase/supabase-js';
import { Link } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, Text } from 'react-native';

import { supabase } from '../../../lib/supabase';
import { hasPendingPushRelease } from '../../notifications/push-device';
import { useAuth } from '../AuthProvider';
import { AuthForm, type Credentials } from '../components/AuthForm';
import { AuthScreenLayout } from '../components/AuthScreenLayout';

const CONNECTION_ERROR = 'ログインできませんでした。接続を確認して、もう一度お試しください。';

export function SignInScreen() {
  const { runAuthAction, isSubmitting } = useAuth();
  const [errorMessage, setErrorMessage] = useState('');
  const [pendingRelease, setPendingRelease] = useState(false);

  useEffect(() => {
    let active = true;
    void hasPendingPushRelease().then(pending => {
      if (active) setPendingRelease(pending);
    }, () => undefined);
    return () => { active = false; };
  }, []);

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
          setErrorMessage('ログインできませんでした。パスワード再設定をお試しください。');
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
      {pendingRelease && <Text accessibilityRole="alert" className="rounded-xl bg-danger-light p-3 text-sm text-text-primary">
        端末通知の解除を確認できませんでした。次回ログイン時に再試行します。
      </Text>}
      <AuthForm
        passwordAutoComplete="current-password"
        submitLabel="ログイン"
        errorMessage={errorMessage}
        onClearError={() => setErrorMessage('')}
        onSubmit={handleSignIn}
      />
      <Link href="/reset-password" asChild>
        <Pressable accessibilityRole="link" disabled={isSubmitting} className="min-h-11 items-center justify-center rounded-xl active:bg-primary-light">
          <Text className="text-sm font-medium text-primary-dark">パスワードを忘れた方</Text>
        </Pressable>
      </Link>
    </AuthScreenLayout>
  );
}
