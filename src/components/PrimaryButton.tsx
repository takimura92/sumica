import { Pressable, Text } from 'react-native';

type PrimaryButtonProps = {
  label: string;
  onPress: () => void;
  disabled?: boolean;
  busy?: boolean;
};

export function PrimaryButton({ label, onPress, disabled, busy }: PrimaryButtonProps) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled, busy }}
      disabled={disabled}
      onPress={onPress}
      className={`min-h-12 items-center justify-center rounded-xl px-4 py-3 ${disabled
        ? 'bg-button-disabled'
        : 'bg-button-primary active:bg-button-primary-pressed'}`}
    >
      <Text className={`text-2xl font-bold ${disabled ? 'text-text-disabled' : 'text-text-on-primary'}`}>
        {label}
      </Text>
    </Pressable>
  );
}
