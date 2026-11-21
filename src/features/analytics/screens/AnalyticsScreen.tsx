import { PendingScreen } from '../../../components/PendingScreen';
import { ScreenLink } from '../../../components/ScreenLink';

export function AnalyticsScreen() {
  return (
    <PendingScreen title="分析">
      <ScreenLink href={{ pathname: '/cleaning/history', params: { from: 'analytics' } }} label="清掃履歴" />
    </PendingScreen>
  );
}
