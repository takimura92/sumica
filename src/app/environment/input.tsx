import { useLocalSearchParams } from 'expo-router';

import { EnvironmentInputScreen } from '../../features/environment/screens/EnvironmentInputScreen';

export default function EnvironmentInputRoute() {
  const { roomId } = useLocalSearchParams<{ roomId?: string }>();
  return <EnvironmentInputScreen initialRoomId={roomId} />;
}
