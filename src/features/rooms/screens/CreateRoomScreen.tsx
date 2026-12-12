import { ScreenLayout } from '../../../components/ScreenLayout';
import { ScreenLink } from '../../../components/ScreenLink';
import { RoomSettingsForm } from '../components/RoomSettingsForm';

export function CreateRoomScreen() {
  return (
    <ScreenLayout title="部屋登録" align="top" keyboardShouldPersistTaps="handled">
      <RoomSettingsForm />
      <ScreenLink href="/settings/rooms" label="部屋の管理へ" dismissTo />
    </ScreenLayout>
  );
}
