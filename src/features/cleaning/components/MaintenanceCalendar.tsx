import ChevronLeft from 'lucide-react-native/icons/chevron-left';
import ChevronRight from 'lucide-react-native/icons/chevron-right';
import { Pressable, Text, View } from 'react-native';
import { useCSSVariable } from 'uniwind';

export const WEEKDAYS = ['月', '火', '水', '木', '金', '土', '日'];

export function MaintenanceCalendar({ year, month, selectedDay, dayCounts, showCounts = true, onSelect, onChangeMonth }: {
  year: number;
  month: number;
  selectedDay: number;
  dayCounts: ReadonlyMap<number, number>;
  showCounts?: boolean;
  onSelect: (day: number) => void;
  onChangeMonth: (offset: number) => void;
}) {
  const iconColor = useCSSVariable('--color-primary-dark') as string;
  const monthStart = new Date(year, month, 1);
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const firstColumn = (monthStart.getDay() + 6) % 7;
  const weekCount = Math.ceil((firstColumn + daysInMonth) / 7);
  const today = new Date();

  return (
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
            const count = dayCounts.get(day) ?? 0;
            const isSelected = day === selectedDay;
            const isToday = year === today.getFullYear() && month === today.getMonth() && day === today.getDate();
            const hasRecord = count > 0;
            const hasDarkFill = isSelected && (showCounts || hasRecord);
            const daySurface = hasDarkFill ? 'bg-primary-dark'
              : !showCounts && hasRecord ? 'bg-primary-light'
              : !showCounts && isSelected ? 'border border-border bg-background'
              : showCounts && isToday ? 'border border-primary' : '';
            const recordLabel = hasRecord ? (showCounts ? `、記録${count}件` : '、記録あり') : '';
            return (
              <Pressable key={column} accessibilityRole="button" accessibilityState={{ selected: isSelected }}
                accessibilityLabel={`${month + 1}月${day}日${isToday ? '、今日' : ''}${recordLabel}`}
                onPress={() => onSelect(day)}
                className={showCounts ? 'min-h-11 flex-1 items-center justify-start active:bg-primary-light'
                  : 'min-h-11 flex-1 items-center justify-center active:bg-primary-light'}>
                <View className={`min-h-7 min-w-7 items-center justify-center rounded-full px-1 ${daySurface}`}>
                  <Text className={hasDarkFill ? 'text-sm font-semibold text-text-on-primary'
                    : !showCounts && hasRecord ? 'text-sm font-semibold text-primary-dark' : 'text-sm text-text-primary'}>{day}</Text>
                </View>
                {showCounts && hasRecord && (
                  <Text className="rounded-full bg-primary-light px-1 text-xs font-semibold text-primary-dark">
                    {count > 99 ? '99+' : count}
                  </Text>
                )}
              </Pressable>
            );
          })}
        </View>
      ))}
      {showCounts && (
        <View className="flex-row items-center gap-2 px-2 pb-1">
          <View className="size-2 rounded-full bg-primary" />
          <Text className="text-xs text-text-secondary">数字はその日の記録件数</Text>
        </View>
      )}
    </View>
  );
}
