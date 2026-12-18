import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { Pressable, Text } from 'react-native';

import { LoadingSpinner } from '../../components/LoadingSpinner';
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
  // Tab navigation can drop URL params. An explicit room from Home always wins.
  const [lastRoomId, setLastRoomId] = useState<string>();
  const selectedId = roomId ?? (mode === 'analytics' ? lastRoomId : undefined);
  const request = useRef<AbortController | null>(null);
  const [rooms, setRooms] = useState<RoomSummary[]>([]);
  const [result, setResult] = useState<Assessment | 'failed' | 'empty' | 'missing'>();

  const reload = useCallback(() => {
    request.current?.abort();
    const controller = new AbortController();
    request.current = controller;
    const { signal } = controller;
    async function update() {
      const options = await listRooms(signal);
      if (signal.aborted) return;
      setRooms(options);
      if (!options.length) return setResult('empty');
      const selected = selectedId === undefined ? options[0] : options.find(room => room.id === selectedId);
      if (!selected) return setResult('missing');
      if (mode === 'analytics' && selectedId !== undefined) setLastRoomId(selected.id);
      const layout = await loadRoom(selected.id);
      if (signal.aborted) return;
      const next = await loadAssessment(layout, signal, mode !== 'priorities');
      if (!signal.aborted) setResult(next);
    }
    setResult(undefined);
    void update().catch(() => { if (!signal.aborted) setResult('failed'); });
  }, [mode, selectedId]);

  useFocusEffect(useCallback(() => {
    reload();
    return () => request.current?.abort();
  }, [reload]));

  return (
    <ScreenLayout title={titles[mode]} align="top" compact>
      {((mode === 'analytics' && rooms.length > 1) || result === 'missing') && (
        <RoomSelector
          rooms={rooms}
          selectedRoomId={result === 'missing' ? null : selectedId ?? rooms[0].id}
          onSelect={id => router.setParams({ roomId: id })}
        />
      )}
      {!result ? <LoadingSpinner label="分析を読み込んでいます" />
        : result === 'empty' ? (
          <>
            {selectedId !== undefined && <Text accessibilityRole="alert" className="text-text-primary">指定した部屋が見つかりません。</Text>}
            <ScreenLink href="/rooms/new" label="部屋を登録する" />
          </>
        )
        : result === 'missing' ? (
          <Text accessibilityRole="alert" className="text-text-primary">
            指定した部屋が見つかりません。表示する部屋を選んでください。
          </Text>
        ) : result === 'failed' ? (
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
          {result && typeof result === 'object' && (
            <ScreenLink href={{ pathname: '/cleaning', params: { roomId: result.room.id, furnitureId: '' } }} label="掃除一覧" />
          )}
          <ScreenLink href="/analytics" label="分析へ戻る" dismissTo />
        </>
      )}
    </ScreenLayout>
  );
}
