import { useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Text } from 'react-native';

import { PrimaryButton } from '../../../components/PrimaryButton';
import { ScreenLayout } from '../../../components/ScreenLayout';
import { ScreenLink } from '../../../components/ScreenLink';
import { RoomLoading2D } from '../components/RoomLoading2D';
import { RoomSettingsForm } from '../components/RoomSettingsForm';
import { loadRoom, type RoomLayout } from '../room-data';

export function RoomDetailScreen() {
  const { roomId } = useLocalSearchParams<{ roomId: string }>();
  return <RoomDetails key={roomId} roomId={roomId} />;
}

function RoomDetails({ roomId }: { roomId: string }) {
  const [result, setResult] = useState<RoomLayout | 'failed' | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [saving, setSaving] = useState(false);

  function reload() {
    if (result === 'failed') setResult(null);
    setAttempt(value => value + 1);
  }

  useEffect(() => {
    let active = true;
    void loadRoom(roomId).then(room => { if (active) setResult(room); }, () => { if (active) setResult('failed'); });
    return () => { active = false; };
  }, [roomId, attempt]);

  return (
    <ScreenLayout title="部屋詳細・編集" align="top" keyboardShouldPersistTaps="handled">
      {result === null && <RoomLoading2D />}
      {result === 'failed' && <>
        <Text accessibilityRole="alert" className="text-text-primary">部屋を読み込めませんでした。</Text>
        <PrimaryButton label="再読み込み" onPress={reload} />
      </>}
      {result && result !== 'failed' && <>
        <RoomSettingsForm key={result.updated_at} room={result} onSaved={reload} onSavingChange={setSaving} />
        {result.shape_vertices && <ScreenLink href={{ pathname: '/rooms/[roomId]/furniture', params: { roomId } }} label="家具配置・編集" disabled={saving} />}
      </>}
      <ScreenLink href="/settings/rooms" label="部屋の管理へ" dismissTo disabled={saving} />
    </ScreenLayout>
  );
}
