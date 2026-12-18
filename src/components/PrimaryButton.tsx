import { Pressable, Text, View } from 'react-native';

import { LoadingSpinner } from './LoadingSpinner';

type PrimaryButtonProps = {
  label: string;
  onPress: () => void;
  disabled?: boolean;
  busy?: boolean;
  compact?: boolean;
  destructive?: boolean;
};

export function PrimaryButton({ label, onPress, disabled, busy, compact, destructive }: PrimaryButtonProps) {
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
        : destructive ? 'border border-danger-dark bg-surface active:bg-danger-light'
        : 'bg-button-primary active:bg-button-primary-pressed'}`}
    >
      <Text className={`${compact ? 'text-sm' : 'text-base'} text-center font-bold ${busy ? 'opacity-0' : disabled ? 'text-text-disabled' : destructive ? 'text-danger-dark' : 'text-text-on-primary'}`}>
        {label}
      </Text>
      {busy && (
        <View className="absolute inset-0 items-center justify-center" pointerEvents="none">
          <LoadingSpinner onButton={!destructive} />
        </View>
      )}
    </Pressable>
  );
}
