import { useIsFocused, useLocalSearchParams } from 'expo-router';
import ChevronLeft from 'lucide-react-native/icons/chevron-left';
import ChevronRight from 'lucide-react-native/icons/chevron-right';
import { useEffect, useMemo, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { useCSSVariable } from 'uniwind';

import { ScreenLayout } from '../../../components/ScreenLayout';
import { ScreenLink } from '../../../components/ScreenLink';
import { supabase } from '../../../lib/supabase';
import { useAuth } from '../../auth/AuthProvider';
import { fetchMaintenanceLogs, type MaintenanceLog } from '../maintenance-logs';

const WEEKDAYS = ['月', '火', '水', '木', '金', '土', '日'];
const ACTIVITY_LABELS = { cleaning: '掃除', washing: '洗濯', drying: '乾燥' };
const TIME_FORMAT = new Intl.DateTimeFormat('ja-JP', { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });

type HistoryState =
  | { status: 'loading' | 'error' }
  | { status: 'ready'; logs: MaintenanceLog[] };

function CalendarMonth({ year, month, selectedDay, onSelect, onChangeMonth, targetId }: {
  year: number;
  month: number;
  selectedDay: number;
  onSelect: (day: number) => void;
  onChangeMonth: (offset: number) => void;
  targetId?: string;
}) {
  const { session, isLoading, hasRestoreError, retrySession } = useAuth();
  const isFocused = useIsFocused();
  const userId = session?.user.id;
  const [state, setState] = useState<HistoryState>({ status: 'loading' });
  const [attempt, setAttempt] = useState(0);
  const iconColor = useCSSVariable('--color-primary-dark') as string;
  const monthStart = new Date(year, month, 1);
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const firstColumn = (monthStart.getDay() + 6) % 7;
  const weekCount = Math.ceil((firstColumn + daysInMonth) / 7);
  const today = new Date();

  useEffect(() => {
    if (!isFocused || !userId || !supabase) return;
    const controller = new AbortController();
    void fetchMaintenanceLogs(new Date(year, month, 1), new Date(year, month + 1, 1), targetId, controller.signal)
      .then(logs => {
        if (!controller.signal.aborted) setState({ status: 'ready', logs });
      })
      .catch(() => {
        if (!controller.signal.aborted) setState({ status: 'error' });
      });
    return () => controller.abort();
  }, [isFocused, year, month, targetId, userId, attempt]);

  const retryHistory = () => {
    setState({ status: 'loading' });
    setAttempt(value => value + 1);
  };

  const logsByDay = useMemo(() => {
    const days = new Map<number, MaintenanceLog[]>();
    if (state.status === 'ready') {
      for (const log of state.logs) {
        const day = new Date(log.performed_at).getDate();
        const entries = days.get(day) ?? [];
        entries.push(log);
        days.set(day, entries);
      }
    }
    return days;
  }, [state]);
  const selectedLogs = logsByDay.get(selectedDay) ?? [];
  const selectedDateLabel = `${month + 1}月${selectedDay}日（${WEEKDAYS[(firstColumn + selectedDay - 1) % 7]}）`;

  return (
    <>
      <View className="gap-1 rounded-2xl border border-border bg-surface p-2">
        <View className="flex-row items-center justify-between pl-2">
          <Text accessibilityRole="header" className="flex-1 text-xl font-bold text-text-primary">
            {year}年{month + 1}月
          </Text>
          <Pressable accessibilityRole="button" accessibilityLabel="前の月" onPress={() => onChangeMonth(-1)}
            className="size-11 items-center justify-center rounded-full active:bg-primary-light">
            <ChevronLeft color={iconColor} size={20} />
          </Pressable>
          <Pressable accessibilityRole="button" accessibilityLabel="次の月" onPress={() => onChangeMonth(1)}
            className="size-11 items-center justify-center rounded-full active:bg-primary-light">
            <ChevronRight color={iconColor} size={20} />
          </Pressable>
        </View>
        <View className="mb-1 flex-row">
          {WEEKDAYS.map(day => (
            <Text key={day} className="flex-1 text-center text-xs font-medium text-text-secondary">{day}</Text>
          ))}
        </View>
        {Array.from({ length: weekCount }, (_, week) => (
          <View key={week} className="flex-row">
            {WEEKDAYS.map((_, column) => {
              const day = week * 7 + column - firstColumn + 1;
              if (day < 1 || day > daysInMonth) return <View key={column} className="flex-1" />;
              const count = logsByDay.get(day)?.length ?? 0;
              const isSelected = day === selectedDay;
              const isToday = year === today.getFullYear() && month === today.getMonth() && day === today.getDate();
              return (
                <Pressable key={column} accessibilityRole="button" accessibilityState={{ selected: isSelected }}
                  accessibilityLabel={`${month + 1}月${day}日${isToday ? '、今日' : ''}${count ? `、記録${count}件` : ''}`}
                  onPress={() => onSelect(day)}
                  className="min-h-11 flex-1 items-center justify-start active:bg-primary-light">
                  <View className={`min-h-7 min-w-7 items-center justify-center rounded-full px-1 ${isSelected ? 'bg-primary-dark' : isToday ? 'border border-primary' : ''}`}>
                    <Text className={isSelected ? 'text-sm font-semibold text-text-on-primary' : 'text-sm text-text-primary'}>{day}</Text>
                  </View>
                  {count > 0 && (
                    <Text className="rounded-full bg-primary-light px-1 text-xs font-semibold text-primary-dark">
                      {count > 99 ? '99+' : count}
                    </Text>
                  )}
                </Pressable>
              );
            })}
          </View>
        ))}
        <View className="flex-row items-center gap-2 px-2 pb-1">
          <View className="size-2 rounded-full bg-primary" />
          <Text className="text-xs text-text-secondary">数字はその日の記録件数</Text>
        </View>
      </View>
      <View className="gap-2 rounded-2xl border border-border bg-surface p-3">
        <Text accessibilityRole="header" className="text-lg font-bold text-text-primary">{selectedDateLabel}</Text>
        {(!supabase || hasRestoreError || !userId || state.status !== 'ready') ? (
          <>
            <Text accessibilityLiveRegion="polite" className="text-sm text-text-secondary">
              {!supabase ? '清掃履歴を表示するには、Supabaseの接続設定が必要です。'
                : hasRestoreError ? 'ログイン状態を確認できませんでした。'
                : isLoading || (userId && state.status === 'loading') ? '清掃履歴を読み込み中…'
                : !userId ? 'ログインすると清掃履歴を確認できます。'
                : '清掃履歴を読み込めませんでした。'}
            </Text>
            {supabase && !userId && !isLoading && !hasRestoreError && <ScreenLink href="/signin" label="ログイン" />}
            {(hasRestoreError || (userId && state.status === 'error')) && (
              <Pressable accessibilityRole="button" className="min-h-11 items-center justify-center rounded-xl bg-primary-light"
                onPress={hasRestoreError ? retrySession : retryHistory}>
                <Text className="font-semibold text-primary-dark">再試行</Text>
              </Pressable>
            )}
          </>
        ) : selectedLogs.length === 0 ? (
          <Text className="text-sm text-text-secondary">この日の記録はありません。</Text>
        ) : selectedLogs.map(log => (
          <View key={log.id} className="gap-1 border-t border-border pt-3">
            <View className="flex-row flex-wrap items-center justify-between gap-2">
              <Text className="rounded-full bg-primary-light px-2 py-1 text-xs font-semibold text-primary-dark">
                {ACTIVITY_LABELS[log.activity_type]}
              </Text>
              <Text className="text-xs text-text-secondary">{TIME_FORMAT.format(new Date(log.performed_at))}</Text>
            </View>
            <Text className="font-semibold text-text-primary">{log.cleaning_targets?.name ?? '清掃対象'}</Text>
            {!!log.cleaning_targets?.rooms?.name && <Text className="text-sm text-text-secondary">{log.cleaning_targets.rooms.name}</Text>}
            {!!log.note && <Text className="text-sm text-text-primary">{log.note}</Text>}
          </View>
        ))}
      </View>
    </>
  );
}

export function CleaningHistoryScreen() {
  const { targetId, from } = useLocalSearchParams<{ targetId?: string; from?: string }>();
  const { session } = useAuth();
  const parent = from === 'analytics' ? '/analytics' : '/cleaning';
  const [selectedDate, setSelectedDate] = useState(() => new Date());
  const year = selectedDate.getFullYear();
  const month = selectedDate.getMonth();

  return (
    <ScreenLayout title="清掃履歴" align="top" compact>
      <CalendarMonth
        key={JSON.stringify([year, month, targetId, session?.user.id])}
        year={year}
        month={month}
        selectedDay={selectedDate.getDate()}
        onSelect={day => setSelectedDate(new Date(year, month, day))}
        onChangeMonth={offset => setSelectedDate(date => new Date(date.getFullYear(), date.getMonth() + offset, 1))}
        targetId={targetId}
      />
      <ScreenLink href={targetId ? { pathname: '/cleaning/[targetId]', params: { targetId } } : parent} label="戻る" dismissTo />
    </ScreenLayout>
  );
}
