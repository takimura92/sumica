import type { ReactNode } from 'react';
import { Text } from 'react-native';

import { LoadingSpinner } from '../../../components/LoadingSpinner';
import { PrimaryButton } from '../../../components/PrimaryButton';
import type { RoomSummary } from '../../rooms/room-data';
import type { CleaningTarget } from '../cleaning-targets';
import { useCleaningTargets } from '../useCleaningTargets';

const DATE_FORMAT = new Intl.DateTimeFormat('ja-JP', {
  dateStyle: 'medium',
  timeStyle: 'short',
});

export function LastMaintenance({ performedAt }: { performedAt?: string }) {
  return (
    <Text className="text-sm text-text-secondary">
      {performedAt ? `最終記録：${DATE_FORMAT.format(new Date(performedAt))}` : '清掃記録なし'}
    </Text>
  );
}

export function CleaningTargetsContent({ targetId, children }: {
  targetId?: string;
  children: (targets: CleaningTarget[], rooms: RoomSummary[]) => ReactNode;
}) {
  const { state, retry } = useCleaningTargets(targetId);

  if (state.status === 'ready' && (!targetId || state.targets.length > 0)) return children(state.targets, state.rooms);
  if (state.status === 'loading') return <LoadingSpinner label="清掃対象を読み込んでいます" />;

  return (
    <>
      <Text accessibilityLiveRegion="polite" className="text-text-primary">
        {state.status === 'error' ? '清掃対象を読み込めませんでした。'
          : 'この清掃対象は現在利用できません。'}
      </Text>
      {state.status === 'error' && <PrimaryButton label="再試行" onPress={retry} />}
    </>
  );
}
