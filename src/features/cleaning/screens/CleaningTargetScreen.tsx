import { useLocalSearchParams } from 'expo-router';

import { PendingScreen } from '../../../components/PendingScreen';
import { ScreenLink } from '../../../components/ScreenLink';

export function CleaningTargetScreen() {
  const { targetId } = useLocalSearchParams<{ targetId: string }>();

  return (
    <PendingScreen title="清掃対象詳細" backTo="/cleaning" backLabel="掃除一覧へ戻る">
      <ScreenLink
        href={{ pathname: '/cleaning/[targetId]/record', params: { targetId } }}
        label="掃除・洗濯記録"
      />
      <ScreenLink href={{ pathname: '/cleaning/history', params: { targetId } }} label="清掃履歴" />
    </PendingScreen>
  );
}
