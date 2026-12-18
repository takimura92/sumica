import { useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, Text } from 'react-native';

import { RoomSelector } from '../../components/RoomSelector';
import { ScreenLayout } from '../../components/ScreenLayout';
import { ScreenLink } from '../../components/ScreenLink';
import { listRooms, loadRoom, type RoomSummary } from '../rooms/room-data';
import { loadAssessment, type Assessment } from './assessment';
import { Findings } from './Findings';
import { MaintenancePlan } from './MaintenancePlan';

const titles = { analytics: '分析', priorities: '掃除の優先順位' };

export function AssessmentView({ mode }: { mode: keyof typeof titles }) {
  const { roomId } = useLocalSearchParams<{ roomId?: string }>();
  const [selection, select] = useState<{ id?: string }>({});
  const [rooms, setRooms] = useState<RoomSummary[]>([]);
  const [result, setResult] = useState<Assessment | 'failed' | 'empty'>();

  useFocusEffect(useCallback(() => {
    const selectedId = mode === 'priorities' ? roomId : selection.id;
    const controller = new AbortController();
    const { signal } = controller;
    async function update() {
      const options = await listRooms(signal);
      if (signal.aborted) return;
      setRooms(options);
      const selected = selectedId ? options.find(room => room.id === selectedId) : options[0];
      if (!selected) return setResult('empty');
      const layout = await loadRoom(selected.id);
      if (signal.aborted) return;
      const next = await loadAssessment(layout, signal, mode !== 'priorities');
      if (!signal.aborted) setResult(next);
    }
    setResult(undefined);
    void update().catch(() => { if (!signal.aborted) setResult('failed'); });
    return () => controller.abort();
  }, [mode, roomId, selection]));

  const reload = () => select(current => ({ ...current }));
  return (
    <ScreenLayout title={titles[mode]} align="top" compact>
      {mode !== 'priorities' && rooms.length > 1 && (
        <RoomSelector rooms={rooms} selectedRoomId={selection.id ?? rooms[0].id} onSelect={id => select({ id })} />
      )}
      {!result ? <Text className="text-text-secondary">記録を確認しています…</Text>
        : result === 'empty' ? <ScreenLink href="/rooms/new" label="部屋を登録する" />
        : result === 'failed' ? (
          <Pressable accessibilityRole="button" className="min-h-12 justify-center" onPress={reload}>
            <Text className="text-primary-dark">読み込めませんでした。もう一度試す</Text>
          </Pressable>
        ) : mode === 'priorities' ? (
          <MaintenancePlan assessment={result} />
        ) : (
          <>
            <Findings assessment={result} />
            <ScreenLink href={{ pathname: '/cleaning/history', params: { from: 'analytics' } }} label="清掃履歴" />
          </>
        )}
      {mode === 'priorities' && (
        <>
          <ScreenLink href={{ pathname: '/cleaning', params: { roomId: roomId ?? '', furnitureId: '' } }} label="掃除一覧" />
          <ScreenLink href="/analytics" label="分析へ戻る" dismissTo />
        </>
      )}
    </ScreenLayout>
  );
}
