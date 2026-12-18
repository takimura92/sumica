import { useState } from 'react';
import { Text } from 'react-native';

import { PrimaryButton } from '../../../components/PrimaryButton';
import { ScreenLayout } from '../../../components/ScreenLayout';
import { ScreenLink } from '../../../components/ScreenLink';
import { supabase } from '../../../lib/supabase';
import { useAuth } from '../../auth/AuthProvider';
import { removePushDevice, setPushProfile } from '../../notifications/push-device';

export function SignOutScreen() {
  const { session, isSubmitting, runAuthAction } = useAuth();
  const [hasError, setHasError] = useState(false);

  function signOut() {
    if (!supabase || !session) return;
    const client = supabase;

    void runAuthAction(async () => {
      setHasError(false);
      try {
        await removePushDevice(session.user.id);
        const { error } = await client.auth.signOut({ scope: 'local' });
        if (error) setHasError(true);
      } catch {
        setPushProfile(session.user.id);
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
        label="ログアウトする"
        destructive
        disabled={!session || isSubmitting}
        busy={isSubmitting}
        onPress={signOut}
      />
      <ScreenLink href="/settings" label="設定へ戻る" disabled={isSubmitting} dismissTo />
    </ScreenLayout>
  );
}
