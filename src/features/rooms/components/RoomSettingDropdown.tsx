import ChevronDown from 'lucide-react-native/icons/chevron-down';
import { Image, Pressable, Text, View } from 'react-native';
import { useCSSVariable } from 'uniwind';

export function RoomSettingDropdown({ label, placeholder, value, options, expanded, onToggle, onSelect }: {
  label: string;
  placeholder: string;
  value: string;
  options: readonly { value: string; label: string; image?: number }[];
  expanded: boolean;
  onToggle: () => void;
  onSelect: (value: string) => void;
}) {
  const iconColor = String(useCSSVariable('--color-text-secondary'));
  const selected = options.find(option => option.value === value);
  const displayValue = selected?.label || value || placeholder;

  return (
    <View className="gap-2">
      <Text className="font-semibold text-text-primary">{label}</Text>
      <Pressable accessibilityRole="button" accessibilityLabel={`${label}：${displayValue}`} accessibilityState={{ expanded }}
        className="min-h-14 flex-row items-center justify-between gap-3 rounded-xl border border-border bg-surface px-4 py-3"
        onPress={onToggle}>
        {selected?.image && <Image accessible={false} className="h-8 w-12 rounded-md" source={selected.image} />}
        <Text className={value ? 'flex-1 text-base text-text-primary' : 'flex-1 text-base text-text-secondary'}>{displayValue}</Text>
        <ChevronDown color={iconColor} size={20} style={{ transform: [{ rotate: expanded ? '180deg' : '0deg' }] }} />
      </Pressable>
      {expanded && (
        <View className="overflow-hidden rounded-xl border border-border bg-surface">
          {options.map((option, index) => (
            <Pressable key={option.value} accessibilityRole="button" accessibilityState={{ selected: value === option.value }}
              className={`min-h-14 flex-row items-center gap-3 px-4 py-3.5 ${index ? 'border-t border-border' : ''} ${value === option.value ? 'bg-primary-light' : 'active:bg-background'}`}
              onPress={() => onSelect(option.value)}>
              {option.image && <Image accessible={false} className="h-9 w-14 rounded-md" source={option.image} />}
              <Text className={value === option.value ? 'flex-1 text-base font-semibold text-primary-dark' : 'flex-1 text-base text-text-primary'}>{option.label}</Text>
            </Pressable>
          ))}
        </View>
      )}
    </View>
  );
}
