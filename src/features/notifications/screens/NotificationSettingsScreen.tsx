import { Text, View } from 'react-native';

import { ScreenLayout } from '../../../components/ScreenLayout';
import { ScreenLink } from '../../../components/ScreenLink';

export function NotificationSettingsScreen() {
  return (
    <ScreenLayout title="通知設定" align="top">
      <View className="gap-2 rounded-2xl border border-border bg-surface p-4">
        <Text className="text-base font-semibold text-text-primary">掃除・洗濯のリマインダー</Text>
        <Text className="text-text-secondary">リマインダー通知は準備中です。</Text>
      </View>
      <ScreenLink href="/settings" label="設定へ戻る" dismissTo />
    </ScreenLayout>
  );
}
