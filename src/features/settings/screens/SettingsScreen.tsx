import { PendingScreen } from '../../../components/PendingScreen';
import { ScreenLink } from '../../../components/ScreenLink';

export function SettingsScreen() {
  return (
    <PendingScreen title="設定">
      <ScreenLink href="/settings/account" label="アカウント設定" />
      <ScreenLink href="/settings/notifications" label="通知設定" />
      <ScreenLink href="/settings/signout" label="ログアウト" />
    </PendingScreen>
  );
}
