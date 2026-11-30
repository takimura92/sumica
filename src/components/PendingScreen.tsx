import type { Href } from 'expo-router';
import type { PropsWithChildren } from 'react';
import { Text } from 'react-native';

import { ScreenLayout } from './ScreenLayout';
import { ScreenLink } from './ScreenLink';

type PendingScreenProps = PropsWithChildren<{
  title: string;
  backTo?: Href;
  backLabel?: string;
}>;

export function PendingScreen({ title, backTo, backLabel, children }: PendingScreenProps) {
  return (
    <ScreenLayout title={title}>
      <Text className="text-center text-base text-text-secondary">この機能は準備中です。</Text>
      {children}
      {backTo && backLabel && <ScreenLink href={backTo} label={backLabel} dismissTo />}
    </ScreenLayout>
  );
}
