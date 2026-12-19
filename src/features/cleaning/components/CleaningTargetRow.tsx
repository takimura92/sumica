import { Link } from 'expo-router';
import { useRef, useState } from 'react';
import { Pressable, Text, View } from 'react-native';

import { LoadingSpinner } from '../../../components/LoadingSpinner';
import type { CleaningTarget } from '../cleaning-targets';
import { ACTIVITY_LABELS, recordMaintenance, removeMaintenance } from '../maintenance-logs';
import { useTutorialAnchor, useTutorialLayoutChange } from '../../onboarding/tutorial-targets';

const MILLISECONDS_PER_DAY = 24 * 60 * 60 * 1000;

function calendarDay(date: Date) {
  return Date.UTC(date.getFullYear(), date.getMonth(), date.getDate());
}

function relativeDay(date: string) {
  const days = (calendarDay(new Date()) - calendarDay(new Date(date))) / MILLISECONDS_PER_DAY;
  return days <= 0 ? '今日' : `${days}日前`;
}

type Props = {
  target: Pick<CleaningTarget, 'id' | 'name' | 'default_activity_type'> & Partial<Pick<CleaningTarget, 'today_logs' | 'maintenance_logs'>>;
  priority?: { rank: number; level: string | null };
  previous?: string;
  onRecorded?: () => void;
  tutorialTarget?: boolean;
};

export function CleaningTargetRow({ target, previous, priority, onRecorded, tutorialTarget }: Props) {
  const [entries, setEntries] = useState(target.today_logs ?? []);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState('');
  const [isConfirming, setIsConfirming] = useState(false);
  const pending = useRef(false);
  const today = calendarDay(new Date());
  const completed = entries.find(entry => calendarDay(new Date(entry.performed_at)) === today);
  const guidesRecording = tutorialTarget && !completed && !isSaving && !isConfirming;
  const recordAnchor = useTutorialAnchor(guidesRecording ? 'cleaning-record' : undefined);
  const notifyLayout = useTutorialLayoutChange('cleaning-record');
  const activity = completed?.activity_type ?? target.default_activity_type;
  const latest = entries[0] ?? target.maintenance_logs?.[0] ?? (previous ? { performed_at: previous, activity_type: activity } : undefined);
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
        if (onRecorded) {
          if (!entry.created && entry.activity_type !== activity) {
            setError('今日はすでに' + ACTIVITY_LABELS[entry.activity_type] + 'が記録されています。' + ACTIVITY_LABELS[activity] + 'は保存されませんでした。');
          } else {
            onRecorded();
          }
          return;
        }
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
        {priority && (
          <View className="items-center">
            <Text className="text-sm font-bold text-primary-dark">{priority.rank}位</Text>
            <Text className="text-xs text-text-secondary">優先度{priority.level}</Text>
          </View>
        )}
        <Link href={{ pathname: '/cleaning/[targetId]/record', params: { targetId: target.id, from: onRecorded ? 'home' : 'list', activity } }} asChild>
          <Pressable accessibilityRole="link" accessibilityLabel={`${target.name}の作業の種類やメモを入力`}
            className="min-h-11 flex-1 justify-center rounded-lg active:bg-primary-light">
            <Text className="text-sm font-bold text-text-primary">{target.name}{onRecorded && activity !== 'cleaning' ? `・${ACTIVITY_LABELS[activity]}` : ''}</Text>
            <Text accessibilityLiveRegion="polite" className="text-xs text-text-secondary">{status}</Text>
          </Pressable>
        </Link>
        <Pressable
          ref={recordAnchor}
          onLayout={guidesRecording ? notifyLayout : undefined}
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
            : <Text className="text-sm font-bold text-text-on-primary">記録</Text>}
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
