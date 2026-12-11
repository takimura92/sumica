import ChevronDown from 'lucide-react-native/icons/chevron-down';
import { Pressable, Text, View } from 'react-native';
import { useCSSVariable } from 'uniwind';

export function RoomSettingDropdown({ label, placeholder, value, options, expanded, onToggle, onSelect }: {
  label: string;
  placeholder: string;
  value: string;
  options: readonly { value: string; label: string }[];
  expanded: boolean;
  onToggle: () => void;
  onSelect: (value: string) => void;
}) {
  const iconColor = String(useCSSVariable('--color-text-secondary'));
  const displayValue = options.find(option => option.value === value)?.label || value || placeholder;

  return (
    <View className="gap-2">
      <Text className="font-semibold text-text-primary">{label}</Text>
      <Pressable accessibilityRole="button" accessibilityLabel={`${label}：${displayValue}`} accessibilityState={{ expanded }}
        className="min-h-14 flex-row items-center justify-between gap-3 rounded-xl border border-border bg-surface px-4 py-3"
        onPress={onToggle}>
        <Text className={value ? 'text-base text-text-primary' : 'text-base text-text-secondary'}>{displayValue}</Text>
        <ChevronDown color={iconColor} size={20} style={{ transform: [{ rotate: expanded ? '180deg' : '0deg' }] }} />
      </Pressable>
      {expanded && (
        <View className="overflow-hidden rounded-xl border border-border bg-surface">
          {options.map((option, index) => (
            <Pressable key={option.value} accessibilityRole="button" accessibilityState={{ selected: value === option.value }}
              className={`min-h-14 shrink-0 justify-center px-4 py-3.5 ${index ? 'border-t border-border' : ''} ${value === option.value ? 'bg-primary-light' : 'active:bg-background'}`}
              onPress={() => onSelect(option.value)}>
              <Text className="text-base text-text-primary">{option.label}</Text>
            </Pressable>
          ))}
        </View>
      )}
    </View>
  );
}
