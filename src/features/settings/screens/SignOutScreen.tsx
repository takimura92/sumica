import { useState } from 'react';
import { Alert, Platform, Text } from 'react-native';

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
      const released = await removePushDevice(session.user.id).catch(() => false);
      if (!released && Platform.OS !== 'web') {
        Alert.alert('端末通知の解除を確認できませんでした', 'ログアウトは続行し、次回ログイン時に端末登録の解除を再試行します。');
      }
      try {
        const { error } = await client.auth.signOut({ scope: 'local' });
        if (error) throw error;
      } catch {
        const { data } = await client.auth.getSession();
        if (data.session?.user.id === session.user.id) {
          setPushProfile(session.user.id);
          setHasError(true);
        }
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
      <ScreenLink
        href={session?.user.user_metadata.onboarding_region_pending === true ? '/onboarding/region' : '/settings'}
        label={session?.user.user_metadata.onboarding_region_pending === true ? '地域設定へ戻る' : '設定へ戻る'}
        disabled={isSubmitting} dismissTo
      />
    </ScreenLayout>
  );
}
