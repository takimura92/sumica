import { useLocalSearchParams } from 'expo-router';

import { PendingScreen } from '../../../components/PendingScreen';

export function RecordMaintenanceScreen() {
  const { targetId } = useLocalSearchParams<{ targetId: string }>();

  return (
    <PendingScreen
      title="掃除・洗濯記録"
      backTo={{ pathname: '/cleaning/[targetId]', params: { targetId } }}
      backLabel="清掃対象詳細へ戻る"
    />
  );
}
