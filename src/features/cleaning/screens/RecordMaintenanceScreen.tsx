import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, Text, TextInput, View } from 'react-native';

import { PrimaryButton } from '../../../components/PrimaryButton';
import { ScreenLayout } from '../../../components/ScreenLayout';
import { ScreenLink } from '../../../components/ScreenLink';
import { isBed } from '../bed-targets';
import { isLayoutlessRoomType } from '../../rooms/room-types';
import type { CleaningTarget } from '../cleaning-targets';
import { BedActions } from '../components/BedActions';
import { CleaningTargetsContent } from '../components/CleaningTargetsContent';
import { MaintenanceHistoryCalendar } from '../components/MaintenanceHistoryCalendar';
import { ACTIVITY_LABELS, MAINTENANCE_NOTE_MAX_LENGTH, type ActivityType } from '../maintenance-logs';
import { useRecordMaintenance } from '../useRecordMaintenance';

const ACTIVITIES: ActivityType[] = ['cleaning', 'washing', 'drying'];

type MaintenanceDraft = { activity?: ActivityType; note?: string };

function MaintenanceForm({ target, draft, onChangeDraft, onSave }: {
  target: CleaningTarget;
  draft?: MaintenanceDraft;
  onChangeDraft: (change: MaintenanceDraft) => void;
  onSave: (savedDraft?: MaintenanceDraft) => void;
}) {
  const existing = target.today_logs[0];
  const bed = isBed(target);
  const wetPlace = target.target_type === 'place' && !target.furniture_id && isLayoutlessRoomType(target.rooms.room_type);
  const showActivity = !wetPlace && (!bed || (!!existing && existing.activity_type !== 'cleaning'));
  const activity = wetPlace ? existing?.activity_type ?? 'cleaning'
    : bed && !existing ? 'cleaning' : draft?.activity ?? existing?.activity_type ?? target.default_activity_type;
  const note = draft?.note ?? existing?.note ?? '';
  const { state, save } = useRecordMaintenance(target.id, existing);
  const isSaving = state.status === 'saving';

  async function saveRecord() {
    if (await save(activity, draft?.note)) onSave(draft);
  }

  return (
    <>
      <View className="gap-3 rounded-2xl border border-border bg-surface p-4">
        <Text className="text-sm text-text-secondary">{target.rooms.name}</Text>
        <Text accessibilityRole="header" className="text-lg font-bold text-text-primary">{target.name}</Text>
        {bed && <BedActions bed={target} />}
        {state.status === 'saved' ? (
          <>
            <Text accessibilityLiveRegion="polite" className="text-text-primary">
              {existing ? '今日の記録を更新しました。' : '清掃履歴に保存しました。'}
            </Text>
          </>
        ) : (
          <>
            {showActivity && <Text className="font-semibold text-text-primary">作業の種類</Text>}
            {showActivity && <View className="flex-row flex-wrap gap-2">
              {ACTIVITIES.map(value => (
                <Pressable
                  key={value}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: activity === value, disabled: isSaving }}
                  disabled={isSaving}
                  onPress={() => onChangeDraft({ activity: value })}
                  className={activity === value
                    ? 'min-h-11 justify-center rounded-xl border border-primary bg-primary-light px-4'
                    : 'min-h-11 justify-center rounded-xl border border-border px-4'}
                >
                  <Text className="font-semibold text-text-primary">{ACTIVITY_LABELS[value]}</Text>
                </Pressable>
              ))}
            </View>}
            <Text className="font-semibold text-text-primary">メモ（任意・{MAINTENANCE_NOTE_MAX_LENGTH}字まで）</Text>
            <TextInput
              accessibilityLabel={`メモ（任意・${MAINTENANCE_NOTE_MAX_LENGTH}字まで）`}
              className="min-h-26 rounded-xl border border-border p-3 text-base text-text-primary"
              editable={!isSaving}
              multiline
              maxLength={MAINTENANCE_NOTE_MAX_LENGTH}
              value={note}
              onChangeText={value => onChangeDraft({ activity, note: value })}
            />
            {state.status === 'error' && (
              <Text accessibilityLiveRegion="polite" className="text-text-primary">
                記録を保存できませんでした。もう一度お試しください。
              </Text>
            )}
            {state.status === 'conflict' && (
              <Text accessibilityLiveRegion="polite" className="text-text-primary">
                今日の記録が変更されました。画面を開き直してください。
              </Text>
            )}
            <PrimaryButton
              label={existing ? '変更を保存' : bed ? 'ベッドを記録する' : '記録'}
              compact
              disabled={isSaving || state.status === 'conflict'
                || (!!existing && activity === existing.activity_type && note === (existing.note ?? ''))}
              busy={isSaving}
              onPress={() => void saveRecord()}
            />
          </>
        )}
      </View>
      <Text accessibilityRole="header" className="mt-2 text-lg font-bold text-text-primary">{target.name}の清掃履歴</Text>
      <MaintenanceHistoryCalendar key={state.status === 'saved' ? 'saved' : 'current'} targetId={target.id} />
    </>
  );
}

function TargetMaintenanceForm({ targetId, activity }: { targetId: string; activity?: ActivityType }) {
  const [draft, setDraft] = useState<MaintenanceDraft>();

  return (
    <CleaningTargetsContent targetId={targetId}>
      {([target]) => (
        <MaintenanceForm
          target={target}
          draft={draft ?? (!target.today_logs.length && activity ? { activity } : undefined)}
          onChangeDraft={change => setDraft(current => ({ ...current, ...change }))}
          onSave={savedDraft => setDraft(current => current === savedDraft ? undefined : current)}
        />
      )}
    </CleaningTargetsContent>
  );
}

export function RecordMaintenanceScreen() {
  const { targetId, from, roomId, activity } = useLocalSearchParams<{
    targetId: string; from?: string; roomId?: string; activity?: string;
  }>();
  const fromList = from === 'list';

  return (
    <ScreenLayout title="掃除・洗濯記録" align="top" compact keyboardShouldPersistTaps="handled">
      <TargetMaintenanceForm key={targetId} targetId={targetId} activity={ACTIVITIES.find(value => value === activity)} />
      {from === 'bed' && router.canGoBack() ? (
        <Pressable accessibilityRole="button" className="min-h-12 justify-center" onPress={() => router.back()}>
          <Text className="text-center font-semibold text-primary-dark">戻る</Text>
        </Pressable>
      ) : from === 'priorities' && roomId ? (
        <ScreenLink href={{ pathname: '/risk-assessment/priorities', params: { roomId } }} label="掃除の優先順位へ戻る" dismissTo />
      ) : <ScreenLink
        href={from === 'home' ? '/' : fromList ? '/cleaning' : { pathname: '/cleaning/[targetId]', params: { targetId } }}
        label={from === 'home' ? 'ホームへ戻る' : fromList ? '掃除一覧へ戻る' : '清掃対象詳細へ戻る'}
        dismissTo
      />}
    </ScreenLayout>
  );
}
