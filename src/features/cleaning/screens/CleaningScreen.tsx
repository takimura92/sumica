import { Link, router, useLocalSearchParams } from 'expo-router';
import { useRef, useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';

import { LoadingSpinner } from '../../../components/LoadingSpinner';
import { ScreenLayout } from '../../../components/ScreenLayout';
import type { CleaningTarget } from '../cleaning-targets';
import { CleaningTargetsContent } from '../components/CleaningTargetsContent';
import { ACTIVITY_LABELS, recordMaintenance, removeMaintenance } from '../maintenance-logs';

const MILLISECONDS_PER_DAY = 24 * 60 * 60 * 1000;

function calendarDay(date: Date) {
  return Date.UTC(date.getFullYear(), date.getMonth(), date.getDate());
}

function relativeDay(date: string) {
  const days = (calendarDay(new Date()) - calendarDay(new Date(date))) / MILLISECONDS_PER_DAY;
  return days <= 0 ? '今日' : `${days}日前`;
}

function CleaningTargetRow({ target }: { target: CleaningTarget }) {
  const [entries, setEntries] = useState(target.today_logs);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState('');
  const [isConfirming, setIsConfirming] = useState(false);
  const pending = useRef(false);
  const today = calendarDay(new Date());
  const completed = entries.find(entry => calendarDay(new Date(entry.performed_at)) === today);
  const activity = completed?.activity_type ?? target.default_activity_type;
  const latest = entries[0] ?? target.maintenance_logs[0];
  const status = error || (latest ? `最終${ACTIVITY_LABELS[latest.activity_type]}：${relativeDay(latest.performed_at)}`
    : '記録なし');

  async function toggle(confirmed = false) {
    if (pending.current) return;
    if (completed && calendarDay(new Date(completed.performed_at)) !== calendarDay(new Date())) {
      setIsConfirming(false);
      setEntries([...entries]);
      return;
    }
    if (completed?.note != null && !confirmed) {
      setIsConfirming(true);
      return;
    }
    setIsConfirming(false);
    pending.current = true;
    setIsSaving(true);
    setError('');
    try {
      if (completed) {
        if (!await removeMaintenance(completed)) {
          setError('記録が変更されました。掃除一覧を開き直してください。');
          return;
        }
        setEntries(current => current.filter(entry => entry.id !== completed.id));
      } else {
        const entry = await recordMaintenance(target.id, activity);
        setEntries(current => [entry, ...current.filter(item => item.id !== entry.id)]
          .sort((a, b) => Date.parse(b.performed_at) - Date.parse(a.performed_at)));
      }
    } catch {
      setError(completed ? '取り消せませんでした' : '保存できませんでした');
    } finally {
      pending.current = false;
      setIsSaving(false);
    }
  }

  return (
    <View className="rounded-xl border border-border bg-surface px-3 py-1.5">
      <View className="flex-row items-center gap-3">
        <Link href={{ pathname: '/cleaning/[targetId]/record', params: { targetId: target.id, from: 'list' } }} asChild>
          <Pressable accessibilityRole="link" accessibilityLabel={`${target.name}の作業の種類やメモを入力`}
            className="min-h-11 flex-1 justify-center rounded-lg active:bg-primary-light">
            <Text className="text-sm font-bold text-text-primary">{target.name}</Text>
            <Text accessibilityLiveRegion="polite" className="text-xs text-text-secondary">{status}</Text>
          </Pressable>
        </Link>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`${target.name}の${ACTIVITY_LABELS[activity]}を${completed ? '取り消す' : '記録'}`}
          accessibilityState={{ disabled: isSaving || isConfirming, busy: isSaving }}
          disabled={isSaving || isConfirming}
          hitSlop={6}
          onPress={() => void toggle()}
          className={isSaving
            ? 'h-8 w-14 items-center justify-center rounded-lg bg-button-primary'
            : completed
              ? 'h-8 w-14 items-center justify-center rounded-lg border border-border bg-surface active:bg-background'
              : 'h-8 w-14 items-center justify-center rounded-lg bg-button-primary active:bg-button-primary-pressed'}
        >
          {isSaving ? <LoadingSpinner onButton />
            : completed ? <Text className="text-sm font-semibold text-text-secondary">戻す</Text>
            : <Text className="text-[18px] font-bold text-text-on-primary">記録</Text>}
        </Pressable>
      </View>
      {isConfirming && (
        <View className="gap-1 border-t border-border pt-2">
          <Text accessibilityLiveRegion="polite" className="text-sm text-text-primary">
            メモ付きの{ACTIVITY_LABELS[activity]}記録です。メモも一緒に削除しますか？
          </Text>
          <View className="flex-row flex-wrap justify-end gap-2">
            <Pressable accessibilityRole="button" onPress={() => setIsConfirming(false)}
              className="min-h-11 justify-center rounded-lg px-3 active:bg-background">
              <Text className="text-sm font-semibold text-text-primary">キャンセル</Text>
            </Pressable>
            <Pressable accessibilityRole="button" onPress={() => void toggle(true)}
              className="min-h-11 justify-center rounded-lg bg-primary-light px-3 active:opacity-70">
              <Text className="text-sm font-semibold text-primary-dark">記録を取り消す</Text>
            </Pressable>
          </View>
        </View>
      )}
    </View>
  );
}

export function CleaningScreen() {
  const { furnitureId } = useLocalSearchParams<{ furnitureId?: string }>();
  const [selectedRoomId, setSelectedRoomId] = useState<string>();

  return (
    <ScreenLayout title="掃除一覧" align="top" compact>
      <CleaningTargetsContent>
        {(targets, rooms) => {
          const selectedFurniture = furnitureId
            ? targets.find(target => target.furniture_id === furnitureId && target.target_type === 'furniture')
            : undefined;
          const selectedRoom = rooms.find(room => room.id === (selectedFurniture?.rooms.id ?? selectedRoomId)) ?? rooms[0];

          return (
            <>
              {selectedRoom ? (
                <>
                  <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerClassName="gap-2">
                    {rooms.map(room => {
                      const selected = room.id === selectedRoom.id;
                      return (
                        <Pressable key={room.id}
                          accessibilityRole="button" accessibilityState={{ selected }}
                          className={selected
                            ? 'min-h-11 justify-center rounded-full border border-primary bg-primary-light px-4'
                            : 'min-h-11 justify-center rounded-full border border-border bg-surface px-4 active:bg-primary-light'}
                          onPress={() => {
                            setSelectedRoomId(room.id);
                            if (furnitureId) router.setParams({ furnitureId: '' });
                          }}>
                          <Text className={selected ? 'text-sm font-bold text-primary-dark' : 'text-sm font-medium text-text-primary'}>{room.name}</Text>
                        </Pressable>
                      );
                    })}
                  </ScrollView>
                  <Text accessibilityRole="header" className="text-base font-bold text-text-primary">{selectedRoom.name}</Text>
                  {furnitureId && !selectedFurniture && (
                    <Text className="text-sm text-text-primary">選んだ家具の清掃対象を取得できませんでした。</Text>
                  )}
                  {!targets.some(target => target.rooms.id === selectedRoom.id) && (
                    <Text className="text-sm text-text-primary">この部屋に清掃対象はありません。</Text>
                  )}
                  {(selectedFurniture
                    ? [selectedFurniture, ...targets.filter(target => target.id !== selectedFurniture.id)]
                    : targets).map(target => (
                    <View key={target.id} className={target.rooms.id === selectedRoom.id ? undefined : 'hidden'}>
                      <CleaningTargetRow target={target} />
                    </View>
                  ))}
                </>
              ) : (
                <Text className="text-sm text-text-primary">部屋を登録すると、清掃対象を表示できます。</Text>
              )}
              <Link href="/cleaning/history" asChild>
                <Pressable accessibilityRole="link" className="min-h-11 justify-center self-end rounded-lg px-2 active:bg-primary-light">
                  <Text className="text-sm font-semibold text-primary-dark">清掃履歴</Text>
                </Pressable>
              </Link>
            </>
          );
        }}
      </CleaningTargetsContent>
    </ScreenLayout>
  );
}
