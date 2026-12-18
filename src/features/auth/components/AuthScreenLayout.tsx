import type { PropsWithChildren } from 'react';
import { Pressable, Text } from 'react-native';

import { PrimaryButton } from '../../../components/PrimaryButton';
import { ScreenLayout } from '../../../components/ScreenLayout';
import { ScreenLink } from '../../../components/ScreenLink';
import { useAuth } from '../AuthProvider';

type AuthScreenLayoutProps = PropsWithChildren<{
  title: string;
  alternateHref: '/signin' | '/signup';
  alternateLabel: string;
  onAlternatePress?: () => void;
  alternateDisabled?: boolean;
}>;

export function AuthScreenLayout({
  title,
  alternateHref,
  alternateLabel,
  onAlternatePress,
  alternateDisabled = false,
  children,
}: AuthScreenLayoutProps) {
  const { hasRestoreError, isSubmitting, retrySession } = useAuth();

  return (
    <ScreenLayout title={title} keyboardShouldPersistTaps="handled">
      {hasRestoreError ? (
        <>
          <Text accessibilityRole="alert" className="text-center text-base text-text-primary">
            保存済みのログイン状態を復元できませんでした。接続を確認して、もう一度お試しください。
          </Text>
          <PrimaryButton label="セッションの復元を再試行" onPress={retrySession} />
        </>
      ) : children}
      {onAlternatePress ? (
        <Pressable accessibilityRole="button" accessibilityState={{ disabled: isSubmitting || alternateDisabled }}
          disabled={isSubmitting || alternateDisabled} onPress={onAlternatePress}
          className="min-h-12 items-center justify-center rounded-xl border border-border px-4 py-3">
          <Text className="text-center font-medium text-primary-dark">{alternateLabel}</Text>
        </Pressable>
      ) : <ScreenLink href={alternateHref} label={alternateLabel} disabled={isSubmitting || alternateDisabled} replace />}
    </ScreenLayout>
  );
}
