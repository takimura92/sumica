import { PendingScreen } from '../../../components/PendingScreen';
import { ScreenLink } from '../../../components/ScreenLink';

export function RiskAssessmentScreen() {
  return (
    <PendingScreen title="リスク評価詳細" backTo="/" backLabel="ホームへ戻る">
      <ScreenLink href="/risk-assessment/priorities" label="掃除優先順位" />
    </PendingScreen>
  );
}
