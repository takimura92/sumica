import { useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useMemo, useRef, useState } from 'react';
import { Pressable, Text, View } from 'react-native';

import { ScreenLayout } from '../../../components/ScreenLayout';
import { ScreenLink } from '../../../components/ScreenLink';
import { supabase } from '../../../lib/supabase';
import { useAuth } from '../../auth/AuthProvider';
import { MaintenanceCalendar, WEEKDAYS } from '../components/MaintenanceCalendar';
import { fetchMaintenanceLogs, type MaintenanceLog } from '../maintenance-logs';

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
  const userId = session?.user.id;
  const [state, setState] = useState<HistoryState>({ status: 'loading' });
  const activeRequest = useRef<AbortController | null>(null);

  const loadHistory = useCallback(() => {
    if (!userId || !supabase) return;
    activeRequest.current?.abort();
    setState({ status: 'loading' });
    const controller = new AbortController();
    activeRequest.current = controller;
    void fetchMaintenanceLogs(new Date(year, month, 1), new Date(year, month + 1, 1), targetId, controller.signal)
      .then(logs => {
        if (!controller.signal.aborted) setState({ status: 'ready', logs });
      })
      .catch(() => {
        if (!controller.signal.aborted) setState({ status: 'error' });
      });
  }, [year, month, targetId, userId]);

  useFocusEffect(useCallback(() => {
    loadHistory();
    return () => {
      activeRequest.current?.abort();
      activeRequest.current = null;
    };
  }, [loadHistory]));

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
  const dayCounts = useMemo(() => new Map([...logsByDay].map(([day, logs]) => [day, logs.length])), [logsByDay]);
  const weekday = (new Date(year, month, selectedDay).getDay() + 6) % 7;
  const selectedDateLabel = `${month + 1}月${selectedDay}日（${WEEKDAYS[weekday]}）`;

  return (
    <>
      <MaintenanceCalendar year={year} month={month} selectedDay={selectedDay} dayCounts={dayCounts}
        onSelect={onSelect} onChangeMonth={onChangeMonth} />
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
                onPress={hasRestoreError ? retrySession : loadHistory}>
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
