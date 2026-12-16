import { useEffect, type PropsWithChildren } from 'react';
import { View } from 'react-native';
import Animated, { cancelAnimation, Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withRepeat, withTiming } from 'react-native-reanimated';

export function Skeleton({ label, children }: PropsWithChildren<{ label: string }>) {
  const reducedMotion = useReducedMotion();
  const opacity = useSharedValue(1);

  useEffect(() => {
    if (reducedMotion) return;
    opacity.set(withRepeat(withTiming(0.55, { duration: 950, easing: Easing.inOut(Easing.sin) }), -1, true));
    return () => cancelAnimation(opacity);
  }, [opacity, reducedMotion]);

  const animated = useAnimatedStyle(() => ({ opacity: opacity.get() }));
  return (
    <View accessible accessibilityRole="progressbar" accessibilityLabel={label} accessibilityState={{ busy: true }}>
      <Animated.View className="gap-2" style={animated}>{children}</Animated.View>
    </View>
  );
}

export function SkeletonBlock({ className }: { className: string }) {
  return <View className={`rounded-md bg-border ${className}`} />;
}
