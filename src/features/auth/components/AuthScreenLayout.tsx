import { Text } from 'react-native';

import { ScreenLayout } from '../../../components/ScreenLayout';
import { ScreenLink } from '../../../components/ScreenLink';

type AuthScreenLayoutProps = {
  title: string;
  alternateHref: '/signin' | '/signup';
  alternateLabel: string;
};

export function AuthScreenLayout({ title, alternateHref, alternateLabel }: AuthScreenLayoutProps) {
  return (
    <ScreenLayout title={title}>
      <Text className="text-center text-base text-text-secondary">認証機能は準備中です。</Text>
      <ScreenLink href={alternateHref} label={alternateLabel} replace />
      <ScreenLink href="/" label="ホームへ戻る" dismissTo />
    </ScreenLayout>
  );
}
