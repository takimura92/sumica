import { useLocalSearchParams } from 'expo-router';

import { PendingScreen } from '../../../components/PendingScreen';
import { ScreenLink } from '../../../components/ScreenLink';

export function RoomDetailScreen() {
  const { roomId } = useLocalSearchParams<{ roomId: string }>();

  return (
    <PendingScreen title="部屋詳細・編集" backTo="/" backLabel="ホームへ戻る">
      <ScreenLink
        href={{ pathname: '/rooms/[roomId]/furniture', params: { roomId } }}
        label="家具配置・編集"
      />
    </PendingScreen>
  );
}
