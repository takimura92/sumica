import { Pressable, Text, View } from 'react-native';

import { LoadingSpinner } from './LoadingSpinner';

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
      accessibilityLabel={label}
      accessibilityState={{ disabled: disabled || busy, busy }}
      disabled={disabled || busy}
      onPress={onPress}
      className={`${sizeClass} items-center justify-center rounded-xl ${disabled && !busy
        ? 'bg-button-disabled'
        : 'bg-button-primary active:bg-button-primary-pressed'}`}
    >
      <Text className={`${compact ? 'text-xl' : 'text-2xl'} font-bold ${busy ? 'opacity-0' : disabled ? 'text-text-disabled' : 'text-text-on-primary'}`}>
        {label}
      </Text>
      {busy && (
        <View className="absolute inset-0 items-center justify-center" pointerEvents="none">
          <LoadingSpinner onButton />
        </View>
      )}
    </Pressable>
  );
}
