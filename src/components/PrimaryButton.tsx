import { Pressable, Text } from 'react-native';

type PrimaryButtonProps = {
  label: string;
  onPress: () => void;
  disabled?: boolean;
  busy?: boolean;
  compact?: boolean;
};

export function PrimaryButton({ label, onPress, disabled, busy, compact }: PrimaryButtonProps) {
  const sizeClass = compact ? 'min-h-11 self-center px-5 py-2' : 'min-h-12 px-4 py-3';

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled, busy }}
      disabled={disabled}
      onPress={onPress}
      className={`${sizeClass} items-center justify-center rounded-xl ${disabled
        ? 'bg-button-disabled'
        : 'bg-button-primary active:bg-button-primary-pressed'}`}
    >
      <Text className={`${compact ? 'text-xl' : 'text-2xl'} font-bold ${disabled ? 'text-text-disabled' : 'text-text-on-primary'}`}>
        {label}
      </Text>
    </Pressable>
  );
}
