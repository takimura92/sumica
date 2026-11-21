import { useLocalSearchParams } from 'expo-router';

import { PendingScreen } from '../../../components/PendingScreen';

export function FurnitureLayoutScreen() {
  const { roomId } = useLocalSearchParams<{ roomId: string }>();

  return (
    <PendingScreen
      title="家具配置・編集"
      backTo={{ pathname: '/rooms/[roomId]', params: { roomId } }}
      backLabel="部屋詳細へ戻る"
    />
  );
}
