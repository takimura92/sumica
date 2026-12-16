import { Link, useFocusEffect } from 'expo-router';
import ChevronRight from 'lucide-react-native/icons/chevron-right';
import Plus from 'lucide-react-native/icons/plus';
import { useCallback, useRef, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { useCSSVariable } from 'uniwind';

import { LoadingSpinner } from '../../../components/LoadingSpinner';
import { PrimaryButton } from '../../../components/PrimaryButton';
import { ScreenLayout } from '../../../components/ScreenLayout';
import { ScreenLink } from '../../../components/ScreenLink';
import { listRooms, type RoomSummary } from '../room-data';

export function RoomManagementScreen({ forLayout }: { forLayout: boolean }) {
  const [result, setResult] = useState<RoomSummary[] | 'failed' | null>(null);
  const requestId = useRef(0);
  const [textOnPrimary, secondaryText] = useCSSVariable(['--color-text-on-primary', '--color-text-secondary']);

  const reload = useCallback(() => {
    const id = ++requestId.current;
    setResult(current => current === 'failed' ? null : current);
    void listRooms().then(
      rooms => { if (requestId.current === id) setResult(rooms); },
      () => { if (requestId.current === id) setResult('failed'); },
    );
  }, []);

  useFocusEffect(useCallback(() => {
    reload();
    return () => { requestId.current++; };
  }, [reload]));

  return (
    <ScreenLayout title={forLayout ? '間取りの編集' : '部屋の管理'} align="top">
      <Link href="/rooms/new" asChild>
        <Pressable accessibilityRole="link" className="min-h-12 flex-row items-center justify-center gap-2 rounded-xl bg-button-primary px-4 py-3 active:bg-button-primary-pressed">
          <Plus size={20} color={String(textOnPrimary)} />
          <Text className="text-base font-semibold text-text-on-primary">部屋を登録</Text>
        </Pressable>
      </Link>
      <View className="gap-2">
        <Text accessibilityRole="header" className="text-base font-semibold text-text-primary">登録済みの部屋</Text>
        {result === null && <LoadingSpinner label="部屋の一覧を読み込んでいます" />}
        {result === 'failed' && <>
          <Text accessibilityRole="alert" className="text-text-primary">部屋の一覧を読み込めませんでした。</Text>
          <PrimaryButton label="再読み込み" onPress={reload} />
        </>}
        {Array.isArray(result) && (result.length ? (
          <View className="overflow-hidden rounded-xl border border-border bg-surface">
            {result.map((room, index) => (
              <Link key={room.id} href={{ pathname: '/rooms/[roomId]', params: { roomId: room.id } }} asChild>
                <Pressable accessibilityRole="link" className={`min-h-14 flex-row items-center justify-between gap-3 px-4 py-3 active:bg-primary-light ${index > 0 ? 'border-t border-border' : ''}`}>
                  <Text className="flex-1 text-base font-medium text-text-primary">{room.name}</Text>
                  <ChevronRight size={18} color={String(secondaryText)} />
                </Pressable>
              </Link>
            ))}
          </View>
        ) : <Text className="rounded-xl border border-border bg-surface p-4 text-text-secondary">まだ部屋が登録されていません。</Text>)}
      </View>
      <ScreenLink href="/settings" label="設定へ戻る" dismissTo />
    </ScreenLayout>
  );
}
