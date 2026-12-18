import { Text, View } from 'react-native';

import { ScreenLink } from '../../components/ScreenLink';
import type { Assessment } from './assessment';
import { allergenAdvice, careAdvice, climateAdvice, taskAdvice } from './guidance';
import { TrendChart } from './TrendChart';

function Finding({ title, reason }: { title: string; reason: string }) {
  return (
    <View className="gap-1 border-t border-border pt-3">
      <Text accessibilityRole="header" className="font-semibold text-text-primary">{title}</Text>
      <Text className="text-sm leading-5 text-text-primary">{reason}</Text>
    </View>
  );
}

export function Findings({ assessment }: { assessment: Assessment }) {
  const { room, reading, climate, warnings, due, dust, allergens } = assessment;
  const { df } = climate;
  const emptyValue = reading === undefined ? '—' : '未入力';
  const missing = reading === undefined ? '室内の記録を取得できませんでした。' : '室内の温度と湿度がそろうと確認できます。';
  const floor = room.floor_material;
  const allergenTip = allergenAdvice(allergens);
  const hasHistory = assessment.tasks.some(task => task.ratio !== null);
  const next = due[0];
  const care = next ? taskAdvice(next)
    : hasHistory ? '今日は掃除や洗濯を急ぐ必要はありません。'
    : '掃除や洗濯を記録すると、次の目安がわかります。';
  const checks = [
    room.room_structures.some(item => item.structure_type === 'window') && '窓の結露',
    dust.wallItems.length > 0 && '壁に近い家具の裏',
    room.furniturePlacements.some(item => item.catalog_id === 'bed') && 'ベッド下',
    /風呂|浴室|洗面|トイレ/.test(room.name) && '水回り',
    '収納の湿気',
  ].filter(Boolean).join('、');
  return (
    <>
      <TrendChart assessment={assessment} />
      <View className="gap-2 rounded-2xl border border-border bg-surface p-4">
        <Text className="text-lg font-bold text-text-primary">お手入れの目安</Text>
        {warnings.length > 0 && (
          <View className="gap-1 rounded-xl bg-danger-light p-3">
            <Text className="font-bold text-danger">優先したいお手入れ {warnings.length}件</Text>
            <Text className="text-sm text-text-primary">{taskAdvice(warnings[0])}{warnings[0].warning}</Text>
          </View>
        )}
        {!warnings.length && <Text className="text-sm text-text-primary">{care}</Text>}
        <ScreenLink href={{ pathname: '/risk-assessment/priorities', params: { roomId: room.id } }} label="掃除の優先順位を見る" />
      </View>
      <View className="gap-3 rounded-2xl border border-border bg-surface p-4">
        <Text accessibilityRole="header" className="text-lg font-bold text-text-primary">室内の温度と湿度</Text>
        <View className="flex-row gap-2">
          <View className="flex-1 gap-1 rounded-xl border border-border p-3">
            <Text className="text-xs text-text-secondary">室温</Text>
            <Text className="text-xl font-bold text-text-primary">{reading?.temperature == null ? emptyValue : reading.temperature + '℃'}</Text>
          </View>
          <View className="flex-1 gap-1 rounded-xl border border-border p-3">
            <Text className="text-xs text-text-secondary">湿度</Text>
            <Text className="text-xl font-bold text-text-primary">{reading?.humidity == null ? emptyValue : reading.humidity + '%'}</Text>
          </View>
        </View>
        {reading && <Text className="text-xs text-text-secondary">{new Date(reading.measured_at).toLocaleDateString('ja-JP')} の記録</Text>}
        {df === null && <Text className="text-sm text-text-primary">{missing}</Text>}
        <ScreenLink href={{ pathname: '/environment/input', params: { roomId: room.id } }} label="室内の温度・湿度を記録する" />
        {climateAdvice(climate, checks, floor).map(item => <Finding key={item.title} {...item} />)}
      </View>
      <View className="gap-3 rounded-2xl border border-border bg-surface p-4">
        <Text accessibilityRole="header" className="text-lg font-bold text-text-primary">お手入れのポイント</Text>
        {allergenTip && <Finding title="ダニのアレルゲン対策" reason={allergenTip} />}
        <Finding title="ハウスダスト対策" reason={careAdvice(dust) + dust.floor
          + (dust.wallItems.length ? `壁に近い家具（${dust.wallItems.join('、')}）の周りも確認しましょう。` : '')} />
      </View>
    </>
  );
}
