import type { ReactNode } from 'react';
import { Pressable, Text } from 'react-native';

import { ScreenLayout } from '../../../components/ScreenLayout';
import { ScreenLink } from '../../../components/ScreenLink';
import { useAuth } from '../AuthProvider';

type AuthScreenLayoutProps = {
  title: string;
  alternateHref: '/signin' | '/signup';
  alternateLabel: string;
  children?: ReactNode;
};

export function AuthScreenLayout({
  title,
  alternateHref,
  alternateLabel,
  children,
}: AuthScreenLayoutProps) {
  const { isLoading, hasRestoreError, retrySession } = useAuth();

  return (
    <ScreenLayout title={title}>
      {children ?? (
        <Text className="text-center text-base text-text-primary">
          認証機能は準備中です。
        </Text>
      )}
      {isLoading && (
        <Text accessibilityLiveRegion="polite" className="text-center text-base">
          保存済みのログイン状態を確認中です。
        </Text>
      )}
      {hasRestoreError && (
        <>
          <Text accessibilityRole="alert" className="text-center text-base">
            保存済みのログイン状態を復元できませんでした。
          </Text>
          <Pressable
            accessibilityRole="button"
            onPress={retrySession}
            className="min-h-12 items-center justify-center"
          >
            <Text className="font-medium">セッションの復元を再試行</Text>
          </Pressable>
        </>
      )}
      <ScreenLink href={alternateHref} label={alternateLabel} replace />
      <ScreenLink href="/" label="ホームへ戻る" dismissTo />
    </ScreenLayout>
  );
}