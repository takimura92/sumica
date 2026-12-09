import type { PropsWithChildren } from 'react';
import { Text } from 'react-native';

import { PrimaryButton } from '../../../components/PrimaryButton';
import { ScreenLayout } from '../../../components/ScreenLayout';
import { ScreenLink } from '../../../components/ScreenLink';
import { useAuth } from '../AuthProvider';

type AuthScreenLayoutProps = PropsWithChildren<{
  title: string;
  alternateHref: '/signin' | '/signup';
  alternateLabel: string;
}>;

export function AuthScreenLayout({
  title,
  alternateHref,
  alternateLabel,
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
      <ScreenLink href={alternateHref} label={alternateLabel} disabled={isSubmitting} replace />
    </ScreenLayout>
  );
}
