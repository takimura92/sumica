import { useLocalSearchParams } from 'expo-router';

import { PendingScreen } from '../../../components/PendingScreen';
import { RoomManagementScreen } from '../../rooms/screens/RoomManagementScreen';

const titles = {
  rooms: '部屋の管理',
  furniture: '家具の管理',
  layout: '間取りの編集',
  region: '地域設定',
};

export function SettingsDetailScreen() {
  const { section } = useLocalSearchParams<{ section: string }>();
  if (section === 'rooms' || section === 'layout') return <RoomManagementScreen forLayout={section === 'layout'} />;
  const title = Object.hasOwn(titles, section) ? titles[section as keyof typeof titles] : '設定';

  return (
    <PendingScreen title={title} backTo="/settings" backLabel="設定へ戻る" />
  );
}
