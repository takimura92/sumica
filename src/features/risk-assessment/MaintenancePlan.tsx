import { Link } from 'expo-router';
import { Pressable, Text, View } from 'react-native';

import { ACTIVITY_LABELS } from '../cleaning/maintenance-logs';
import type { Assessment } from './assessment';
import { timingLabel } from './guidance';
import { groupByRecord, priorityLevel, type Task } from './maintenance';

function PriorityRow({ task, rank }: { task: Task; rank?: number }) {
  const level = priorityLevel(task);
  const { target, activity, method, days, daysFromDue, last } = task;
  const action = ACTIVITY_LABELS[activity];
  const timing = daysFromDue !== null ? timingLabel(daysFromDue) : null;
  const previous = last ? '前回 ' + new Date(last).toLocaleDateString('ja-JP') : null;
  const interval = `${days === 3.5 ? '3日半' : days + '日'}ごと`;

  return (
    <View className="gap-2 rounded-2xl border border-border bg-surface p-3">
      <View className="flex-row items-center gap-2">
        {rank !== undefined && (
          <Text accessibilityLabel={rank + '位'} className="min-w-9 text-center text-xl font-bold text-text-primary">{rank}位</Text>
        )}
        <Text accessibilityRole="header" className="flex-1 text-base font-bold text-text-primary">{target.name}</Text>
        {level && (
          <Text className={level === '高' ? 'rounded-lg bg-danger-light px-2 py-1 text-sm font-bold text-danger'
            : level === '中' ? 'rounded-lg bg-primary-light px-2 py-1 text-sm font-bold text-primary-dark'
            : 'rounded-lg bg-background px-2 py-1 text-sm font-semibold text-text-secondary'}>
            優先度 {level}
          </Text>
        )}
      </View>
      <View className="flex-row items-center gap-2">
        <View className="flex-1 gap-1">
          <Text className="text-sm font-semibold text-text-primary">{method}{timing && ' ・ ' + timing}</Text>
          <Text className="text-xs text-text-secondary">{[previous, interval].filter(Boolean).join(' ・ ')}</Text>
        </View>
        <Link href={{ pathname: '/cleaning/[targetId]/record', params: {
          targetId: target.id, from: 'priorities', roomId: target.room_id, activity,
        } }} asChild>
          <Pressable accessibilityRole="link" accessibilityLabel={target.name + 'の' + action + 'を記録する'}
            className="min-h-11 justify-center rounded-xl bg-button-primary px-4 active:bg-button-primary-pressed">
            <Text className="font-bold text-text-on-primary">記録</Text>
          </Pressable>
        </Link>
      </View>
      {task.warning && <Text className="rounded-lg bg-danger-light p-2 text-sm text-text-primary">{task.warning}</Text>}
    </View>
  );
}

export function MaintenancePlan({ assessment }: { assessment: Assessment }) {
  const { ranked, first, checkDate } = groupByRecord(assessment.tasks);
  const sections = [
    { title: 'まだ記録していないもの', tasks: first },
    { title: '記録日を確認してください', tasks: checkDate },
  ];
  return (
    <>
      <Text className="text-base font-bold text-text-primary">{assessment.room.name}</Text>
      {!assessment.tasks.length && <Text className="text-text-secondary">この部屋に掃除の対象はありません。</Text>}
      {ranked.map((task, index) => (
        <PriorityRow key={task.target.id + task.activity} task={task} rank={index + 1} />
      ))}
      {sections.map(({ title, tasks }) => tasks.length > 0 && (
        <View key={title} className="mt-2 gap-3">
          <Text accessibilityRole="header" className="text-base font-bold text-text-primary">{title}</Text>
          {tasks.map(task => <PriorityRow key={task.target.id + task.activity} task={task} />)}
        </View>
      ))}
    </>
  );
}
