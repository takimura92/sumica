import { Pressable, Text, View } from 'react-native';

export type RoomViewMode = '2d' | '3d';

export function RoomViewModeSwitch({ value, onChange }: { value: RoomViewMode; onChange: (mode: RoomViewMode) => void }) {
  return (
    <View accessibilityLabel="間取りの表示形式" className="self-start flex-row rounded-full border border-border bg-background p-1">
      {(['2d', '3d'] as const).map(mode => {
        const selected = mode === value;
        return (
          <Pressable key={mode} accessibilityRole="button" accessibilityLabel={mode.toUpperCase() + '表示'}
            accessibilityState={{ selected }} onPress={() => onChange(mode)}
            className={`min-h-10 min-w-14 items-center justify-center rounded-full px-3 ${selected ? 'bg-button-primary' : 'active:bg-primary-light'}`}>
            <Text className={`text-sm font-bold ${selected ? 'text-text-on-primary' : 'text-text-secondary'}`}>{mode.toUpperCase()}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}
