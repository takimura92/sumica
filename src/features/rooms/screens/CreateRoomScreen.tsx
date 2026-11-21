import { PendingScreen } from '../../../components/PendingScreen';
import { ScreenLink } from '../../../components/ScreenLink';

export function CreateRoomScreen() {
  return (
    <PendingScreen title="部屋登録" backTo="/" backLabel="ホームへ戻る">
      <ScreenLink href="/rooms/templates" label="テンプレート選択" />
    </PendingScreen>
  );
}
