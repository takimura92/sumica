import { useState } from 'react';
import { Text } from 'react-native';

import { PrimaryButton } from '../../../components/PrimaryButton';
import { ScreenLayout } from '../../../components/ScreenLayout';
import { ScreenLink } from '../../../components/ScreenLink';
import { supabase } from '../../../lib/supabase';
import { useAuth } from '../../auth/AuthProvider';

export function SignOutScreen() {
  const { session, isSubmitting, runAuthAction } = useAuth();
  const [hasError, setHasError] = useState(false);

  function signOut() {
    if (!supabase || !session) return;
    const client = supabase;

    void runAuthAction(async () => {
      setHasError(false);
      try {
        const { error } = await client.auth.signOut({ scope: 'local' });
        if (error) setHasError(true);
      } catch {
        setHasError(true);
      }
    });
  }

  return (
    <ScreenLayout title="ログアウト" align="top">
      <Text className="text-base text-text-primary">この端末からログアウトしますか？</Text>
      {hasError && (
        <Text accessibilityRole="alert" className="rounded-xl bg-danger-light p-3 text-base text-text-primary">
          ログアウトできませんでした。接続を確認して、もう一度お試しください。
        </Text>
      )}
      <PrimaryButton
        label={isSubmitting ? 'ログアウト中…' : 'ログアウトする'}
        disabled={!session || isSubmitting}
        busy={isSubmitting}
        onPress={signOut}
      />
      <ScreenLink href="/settings" label="設定へ戻る" disabled={isSubmitting} dismissTo />
    </ScreenLayout>
  );
}
