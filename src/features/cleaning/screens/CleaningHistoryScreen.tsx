import { useLocalSearchParams } from 'expo-router';

import { PendingScreen } from '../../../components/PendingScreen';

export function CleaningHistoryScreen() {
  const { targetId, from } = useLocalSearchParams<{ targetId?: string; from?: string }>();
  const parent = from === 'analytics' ? '/analytics' : '/cleaning';

  return (
    <PendingScreen
      title="清掃履歴"
      backTo={targetId ? { pathname: '/cleaning/[targetId]', params: { targetId } } : parent}
      backLabel="戻る"
    />
  );
}
