import Animated, { useAnimatedStyle, useReducedMotion, withTiming } from 'react-native-reanimated';

export function SelectionHighlight({ selected }: { selected: boolean }) {
  const reduced = useReducedMotion();
  const style = useAnimatedStyle(() => {
    const duration = reduced ? 0 : 180;
    return {
      opacity: withTiming(selected ? 1 : 0, { duration }),
      transform: [{ scaleX: withTiming(selected ? 1 : 0.65, { duration }) }],
    };
  });

  return <Animated.View pointerEvents="none" className="absolute inset-0 rounded-full bg-primary-light" style={style} />;
}
