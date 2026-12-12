import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, Text, TextInput, View } from 'react-native';

import { PrimaryButton } from '../../../components/PrimaryButton';
import { ScreenLayout } from '../../../components/ScreenLayout';
import { ScreenLink } from '../../../components/ScreenLink';
import type { CleaningTarget } from '../cleaning-targets';
import { CleaningTargetsContent } from '../components/CleaningTargetsContent';
import { MaintenanceHistoryCalendar } from '../components/MaintenanceHistoryCalendar';
import { ACTIVITY_LABELS, MAINTENANCE_NOTE_MAX_LENGTH, type ActivityType } from '../maintenance-logs';
import { useRecordMaintenance } from '../useRecordMaintenance';

const ACTIVITIES: ActivityType[] = ['cleaning', 'washing', 'drying'];

function MaintenanceForm({ target }: { target: CleaningTarget }) {
  const existing = target.today_logs[0];
  const [activity, setActivity] = useState(existing?.activity_type ?? target.default_activity_type);
  const [draftNote, setDraftNote] = useState<string>();
  const note = draftNote ?? existing?.note ?? '';
  const { state, save } = useRecordMaintenance(target.id, existing);
  const isSaving = state.status === 'saving';
  const hasConflictingActivity = !!existing && activity !== existing.activity_type
    && target.today_logs.some(entry => entry.activity_type === activity);

  return (
    <>
      <View className="gap-3 rounded-2xl border border-border bg-surface p-4">
        <Text className="text-sm text-text-secondary">{target.rooms.name}</Text>
        <Text accessibilityRole="header" className="text-lg font-bold text-text-primary">{target.name}</Text>
        {state.status === 'saved' ? (
          <>
            <Text accessibilityLiveRegion="polite" className="text-text-primary">
              {existing ? '今日の記録を更新しました。' : `${ACTIVITY_LABELS[activity]}を清掃履歴に保存しました。`}
            </Text>
          </>
        ) : (
          <>
            <Text className="font-semibold text-text-primary">作業の種類</Text>
            <View className="flex-row flex-wrap gap-2">
              {ACTIVITIES.map(value => (
                <Pressable
                  key={value}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: activity === value, disabled: isSaving }}
                  disabled={isSaving}
                  onPress={() => setActivity(value)}
                  className={activity === value
                    ? 'min-h-11 justify-center rounded-xl border border-primary bg-primary-light px-4'
                    : 'min-h-11 justify-center rounded-xl border border-border px-4'}
                >
                  <Text className="font-semibold text-text-primary">{ACTIVITY_LABELS[value]}</Text>
                </Pressable>
              ))}
            </View>
            <Text className="font-semibold text-text-primary">メモ（任意・{MAINTENANCE_NOTE_MAX_LENGTH}字まで）</Text>
            <TextInput
              accessibilityLabel={`メモ（任意・${MAINTENANCE_NOTE_MAX_LENGTH}字まで）`}
              className="min-h-26 rounded-xl border border-border p-3 text-base text-text-primary"
              editable={!isSaving}
              multiline
              maxLength={MAINTENANCE_NOTE_MAX_LENGTH}
              value={note}
              onChangeText={setDraftNote}
            />
            {state.status === 'error' && (
              <Text accessibilityLiveRegion="polite" className="text-text-primary">
                記録を保存できませんでした。もう一度お試しください。
              </Text>
            )}
            {(state.status === 'conflict' || hasConflictingActivity) && (
              <Text accessibilityLiveRegion="polite" className="text-text-primary">
                {state.status === 'conflict' ? '今日の記録が変更されました。画面を開き直してください。'
                  : `今日の${ACTIVITY_LABELS[activity]}は別の記録に保存されています。`}
              </Text>
            )}
            <PrimaryButton
              label={existing ? '変更を保存' : '記録'}
              compact
              disabled={isSaving || state.status === 'conflict' || hasConflictingActivity
                || (!!existing && activity === existing.activity_type && note === (existing.note ?? ''))}
              busy={isSaving}
              onPress={() => void save(activity, draftNote)}
            />
          </>
        )}
      </View>
      <Text accessibilityRole="header" className="mt-2 text-lg font-bold text-text-primary">{target.name}の清掃履歴</Text>
      <MaintenanceHistoryCalendar key={state.status === 'saved' ? 'saved' : 'current'} targetId={target.id} />
    </>
  );
}

export function RecordMaintenanceScreen() {
  const { targetId, from } = useLocalSearchParams<{ targetId: string; from?: string }>();
  const fromList = from === 'list';

  return (
    <ScreenLayout title="掃除・洗濯記録" align="top" compact keyboardShouldPersistTaps="handled">
      <CleaningTargetsContent key={targetId} targetId={targetId}>
        {([target]) => <MaintenanceForm target={target} />}
      </CleaningTargetsContent>
      <ScreenLink
        href={from === 'home' ? '/' : fromList ? '/cleaning' : { pathname: '/cleaning/[targetId]', params: { targetId } }}
        label={from === 'home' ? 'ホームへ戻る' : fromList ? '掃除一覧へ戻る' : '清掃対象詳細へ戻る'}
        dismissTo
      />
    </ScreenLayout>
  );
}
