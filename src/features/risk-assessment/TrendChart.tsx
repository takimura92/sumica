import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import Svg, { Circle, Line } from 'react-native-svg';
import { useCSSVariable } from 'uniwind';

import type { Assessment } from './assessment';
import { growthLabel, timingLabel } from './guidance';

const modes = { maintenance: '掃除のタイミング', environment: 'ダニの増えやすさ' };

const height = 136;
// Keep the reference line centered and reciprocal ratios equally far from it.
const y = (ratio: number) => 8 + (height - 16) / (1 + ratio);
const dateLabel = (timestamp: number) => {
  const date = new Date(timestamp);
  return `${date.getMonth() + 1}/${date.getDate()}`;
};

export function TrendChart({ assessment }: { assessment: Assessment }) {
  const { trend, room } = assessment;
  const [mode, setMode] = useState<keyof typeof modes>(() =>
    trend.slice(-7).some(day => day.maintenance.value !== null) || !trend.slice(-7).some(day => day.environment.value !== null)
      ? 'maintenance' : 'environment');
  const [period, setPeriod] = useState(7);
  const [selected, select] = useState<number>();
  const [width, setWidth] = useState(0);
  const [line, accent, grid, surface] = useCSSVariable(['--color-primary-dark', '--color-primary', '--color-border', '--color-surface']);
  const environment = mode === 'environment';
  const points = trend.slice(-period).map(day => ({ day: day.day, ...day[mode] }));
  const axis = environment ? ['増加', '横ばい', '減少'] : ['遅め', '目安', '早め'];
  const x = (index: number) => 8 + index * (width - 16) / (period - 1);
  const hits = points.flatMap((point, index) => point.value === null ? [] : [{
    index, day: point.day, detail: point.detail, cx: x(index), cy: y(point.value),
    status: 'daysFromDue' in point && point.daysFromDue !== null
      ? timingLabel(point.daysFromDue) : growthLabel(point.value),
  }]);
  const today = hits.find(hit => hit.index === points.length - 1);
  const active = hits.find(hit => hit.index === selected);
  const highlighted = active ?? today;
  const bubbleWidth = Math.min(width, 184);
  const ticks = Array.from({ length: 4 }, (_, index) => Math.round(index * (period - 1) / 3));
  return (
    <View className="gap-2">
      <View className="flex-row flex-wrap items-center justify-between gap-2">
        <Text accessibilityRole="header" className="shrink text-lg font-bold text-text-primary">{room.name}</Text>
        <View className="flex-row gap-1">
          {[7, 30].map(days => (
            <Pressable key={days} accessibilityRole="button" accessibilityState={{ selected: period === days }}
              className="min-h-11 justify-center px-2" onPress={() => { setPeriod(days); select(undefined); }}>
              <Text className={period === days ? 'text-sm font-bold text-primary-dark' : 'text-sm text-text-secondary'}>過去{days}日</Text>
            </Pressable>
          ))}
        </View>
      </View>
      <View className="gap-3 rounded-2xl border border-border bg-surface p-4">
        <View className="flex-row rounded-xl bg-background p-1">
          {(['maintenance', 'environment'] as const).map(key => (
            <Pressable key={key} accessibilityRole="button" accessibilityState={{ selected: mode === key }}
              className={key === mode ? 'min-h-11 flex-1 items-center justify-center rounded-lg bg-primary-light' : 'min-h-11 flex-1 items-center justify-center'}
              onPress={() => { setMode(key); select(undefined); }}>
              <Text className={key === mode ? 'font-bold text-primary-dark' : 'text-text-secondary'}>{modes[key]}</Text>
            </Pressable>
          ))}
        </View>
        {hits.length > 0 ? (
          <>
            <Text accessibilityLiveRegion="polite" className="text-2xl font-bold text-text-primary">{today?.status ?? '今日は判定なし'}</Text>
            <View className="flex-row">
              <View className="w-12 justify-between" style={{ height }}>
                {axis.map((text, index) => (
                  <Text key={text} className={index === 1 ? 'text-xs font-bold text-primary-dark' : 'text-xs text-text-secondary'}>{text}</Text>
                ))}
              </View>
              <View className="flex-1" onLayout={event => setWidth(event.nativeEvent.layout.width)}>
                <View style={{ height }}>
                  <View pointerEvents="none" accessible={false}>
                    <Svg width="100%" height={height}>
                      {[8, height - 8].map(pos => (
                        <Line key={pos} x1={0} x2={width} y1={pos} y2={pos} stroke={String(grid)} strokeDasharray="3 4" />
                      ))}
                      <Line x1={0} x2={width} y1={y(1)} y2={y(1)} stroke={String(accent)} strokeWidth={1.5} strokeDasharray="6 4" />
                      {active && (
                        <Line x1={active.cx} x2={active.cx} y1={0} y2={height}
                          stroke={String(line)} strokeWidth={1.5} strokeDasharray="3 3" />
                      )}
                      {points.map(({ value, day }, index) => {
                        const prev = points[index - 1]?.value;
                        return value !== null && prev != null && (
                          <Line key={day} x1={x(index - 1)} y1={y(prev)} x2={x(index)} y2={y(value)}
                            stroke={String(line)} strokeWidth={2.5} strokeLinecap="round" />
                        );
                      })}
                      {points.map((point, index) => point.value !== null && (
                        <Circle key={point.day} cx={x(index)} cy={y(point.value)} r={highlighted?.index === index ? 5 : period === 7 ? 3 : 2}
                          fill={String(highlighted?.index === index ? accent : line)} stroke={String(surface)} strokeWidth={1} />
                      ))}
                    </Svg>
                  </View>
                  {width > 16 && hits.map((hit, i) => {
                    // Split the plot between visible points so web and native use the same hit areas.
                    const left = i === 0 ? 0 : (hits[i - 1].cx + hit.cx) / 2;
                    const right = i === hits.length - 1 ? width : (hit.cx + hits[i + 1].cx) / 2;
                    return (
                      <Pressable key={hit.day} accessibilityRole="button"
                        accessibilityLabel={dateLabel(hit.day) + '、' + hit.status + '、' + hit.detail}
                        accessibilityState={{ selected: active === hit }}
                        className="absolute top-0"
                        style={{ left, width: right - left, height }}
                        onPress={() => select(active === hit ? undefined : hit.index)} />
                    );
                  })}
                  {active && width > 16 && (
                    <View pointerEvents="none" className="absolute rounded-lg border border-primary bg-surface px-2 py-1"
                      style={{
                        width: bubbleWidth,
                        left: Math.max(0, Math.min(width - bubbleWidth, active.cx - bubbleWidth / 2)),
                        ...(active.cy < height / 2 ? { top: active.cy + 10 } : { bottom: height - active.cy + 10 }),
                      }}>
                      <Text className="text-xs font-bold text-primary-dark">{dateLabel(active.day)} ・ {active.status}</Text>
                      <Text className="text-xs text-text-primary">{active.detail}</Text>
                    </View>
                  )}
                </View>
                <View className="flex-row justify-between pt-1">
                  {ticks.map(index => <Text key={index} className="text-xs text-text-secondary">{dateLabel(points[index].day)}</Text>)}
                </View>
              </View>
            </View>
            <Text className="text-xs leading-5 text-text-secondary">{environment
              ? 'その日の室温と湿度が21日間続いた場合のヤケヒョウヒダニの増減予測です。'
              : '点をタップすると、その日に優先したい掃除や洗濯が表示されます。'}</Text>
            {environment && hits.length < period && <Text className="text-xs text-text-secondary">室内記録が不足した日や予測範囲外の日は空白です。</Text>}
          </>
        ) : (
          <Text className="py-4 text-sm text-text-secondary">{environment && assessment.reading === undefined ? '室内記録を読み込めませんでした。'
            : environment ? 'この期間に予測できる記録がありません。室温20〜30℃、湿度50〜85%の記録が対象です。'
            : '掃除や洗濯を記録すると、ここで変化を確認できます。'}</Text>
        )}
      </View>
    </View>
  );
}
