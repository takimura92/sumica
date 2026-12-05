import { router } from 'expo-router';
import { useRef, useState } from 'react';
import { Pressable, Text } from 'react-native';

import { ScreenLayout } from '../../../components/ScreenLayout';
import { ScreenLink } from '../../../components/ScreenLink';
import { supabase } from '../../../lib/supabase';
import { useAuth } from '../../auth/AuthProvider';

export function SignOutScreen() {
  const { session, isLoading, hasRestoreError } = useAuth();
  const signOutInProgress = useRef(false);
  const [isSigningOut, setIsSigningOut] = useState(false);
  const [hasError, setHasError] = useState(false);

  async function signOut() {
    if (!supabase || !session || signOutInProgress.current) return;

    signOutInProgress.current = true;
    setIsSigningOut(true);
    setHasError(false);
    try {
      const { error } = await supabase.auth.signOut({ scope: 'local' });
      if (error) throw error;
      router.dismissTo('/settings');
    } catch {
      setHasError(true);
    } finally {
      signOutInProgress.current = false;
      setIsSigningOut(false);
    }
  }

  return (
    <ScreenLayout title="ログアウト" align="top">
      <Text className="text-base text-text-primary">
        {isLoading ? 'ログイン状態を確認中です。'
          : hasRestoreError ? 'ログイン状態を確認できませんでした。'
            : session ? 'この端末からログアウトしますか？' : '現在ログインしていません。'}
      </Text>
      {hasError && (
        <Text accessibilityRole="alert" className="text-base text-text-primary">
          ログアウトできませんでした。もう一度お試しください。
        </Text>
      )}
      {session && (
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ disabled: isSigningOut, busy: isSigningOut }}
          disabled={isSigningOut}
          onPress={signOut}
          className={isSigningOut
            ? 'min-h-12 items-center justify-center rounded-xl bg-button-disabled px-4 py-3'
            : 'min-h-12 items-center justify-center rounded-xl bg-button-primary px-4 py-3 active:bg-button-primary-pressed'}
        >
          <Text className={isSigningOut ? 'text-2xl font-bold text-text-disabled' : 'text-2xl font-bold text-text-on-primary'}>
            {isSigningOut ? 'ログアウト中…' : 'ログアウトする'}
          </Text>
        </Pressable>
      )}
      <ScreenLink href="/settings" label="設定へ戻る" dismissTo />
    </ScreenLayout>
  );
}
