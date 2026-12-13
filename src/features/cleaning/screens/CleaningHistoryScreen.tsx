import { useLocalSearchParams } from 'expo-router';

import { ScreenLayout } from '../../../components/ScreenLayout';
import { ScreenLink } from '../../../components/ScreenLink';
import { MaintenanceHistoryCalendar } from '../components/MaintenanceHistoryCalendar';

export function CleaningHistoryScreen() {
  const { targetId, from } = useLocalSearchParams<{ targetId?: string; from?: string }>();
  const parent = from === 'analytics' ? '/analytics' : '/cleaning';

  return (
    <ScreenLayout title="清掃履歴" align="top" compact>
      <MaintenanceHistoryCalendar targetId={targetId} />
      <ScreenLink href={targetId ? { pathname: '/cleaning/[targetId]', params: { targetId } } : parent} label="戻る" dismissTo />
    </ScreenLayout>
  );
}
