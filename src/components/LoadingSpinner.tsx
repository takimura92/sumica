import { ActivityIndicator, Text, View } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';
import { useCSSVariable } from 'uniwind';

export function LoadingSpinner({ label, onButton = false }: { label?: string; onButton?: boolean }) {
  const reducedMotion = useReducedMotion();
  const [primary, white] = useCSSVariable(['--color-button-primary', '--color-text-on-primary']);
  const indicator = reducedMotion ? (
    <View className={onButton
      ? 'size-5 rounded-full border-2 border-text-on-primary border-r-transparent'
      : 'size-5 rounded-full border-2 border-button-primary border-r-transparent'} />
  ) : <ActivityIndicator size="small" color={String(onButton ? white : primary)} accessible={false} />;

  if (!label) return indicator;

  return (
    <View accessible accessibilityRole="progressbar" accessibilityLabel={label}
      accessibilityState={{ busy: true }} accessibilityLiveRegion="polite"
      className="min-h-6 flex-row items-center gap-2">
      {indicator}
      <Text className="shrink text-sm text-text-secondary">{label}</Text>
    </View>
  );
}
