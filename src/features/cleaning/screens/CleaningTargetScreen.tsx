import { useLocalSearchParams } from 'expo-router';
import { Text, View } from 'react-native';

import { ScreenLayout } from '../../../components/ScreenLayout';
import { ScreenLink } from '../../../components/ScreenLink';
import { CleaningTargetsContent, LastMaintenance } from '../components/CleaningTargetsContent';

export function CleaningTargetScreen() {
  const { targetId } = useLocalSearchParams<{ targetId: string }>();

  return (
    <ScreenLayout title="清掃対象詳細" align="top" compact>
      <CleaningTargetsContent key={targetId} targetId={targetId}>
        {([target]) => (
          <>
            <View className="gap-2 rounded-2xl border border-border bg-surface p-4">
              <Text className="text-sm text-text-secondary">{target.rooms.name}</Text>
              <Text accessibilityRole="header" className="text-lg font-bold text-text-primary">{target.name}</Text>
              <LastMaintenance performedAt={target.maintenance_logs[0]?.performed_at} />
            </View>
            <ScreenLink
              href={{ pathname: '/cleaning/[targetId]/record', params: { targetId } }}
              label="作業を記録する"
            />
          </>
        )}
      </CleaningTargetsContent>
      <ScreenLink href={{ pathname: '/cleaning/history', params: { targetId } }} label="清掃履歴" />
      <ScreenLink href="/cleaning" label="掃除一覧へ戻る" dismissTo />
    </ScreenLayout>
  );
}
