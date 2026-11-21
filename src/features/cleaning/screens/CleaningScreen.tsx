import { PendingScreen } from '../../../components/PendingScreen';
import { ScreenLink } from '../../../components/ScreenLink';

export function CleaningScreen() {
  return (
    <PendingScreen title="掃除一覧">
      <ScreenLink href="/cleaning/history" label="清掃履歴" />
    </PendingScreen>
  );
}
