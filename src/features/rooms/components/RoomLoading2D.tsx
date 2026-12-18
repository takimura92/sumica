import { useEffect } from 'react';
import { Image, Text, View } from 'react-native';
import Animated, { cancelAnimation, Easing, Extrapolation, interpolate, useAnimatedStyle, useReducedMotion, useSharedValue, withRepeat, withTiming, type SharedValue } from 'react-native-reanimated';

import { defaultFloorMaterial, flooringFor } from '../layout/flooring';
import { furnitureCatalog, type CatalogId } from '../layout/furniture-catalog';

const LABEL = '部屋を読み込んでいます';

function RoomFurniture({ id, start, className, time }: {
  id: CatalogId;
  start: number;
  className: string;
  time: SharedValue<number>;
}) {
  const furniture = furnitureCatalog[id];
  const style = useAnimatedStyle(() => {
    const progress = interpolate(time.get(), [start, start + 460], [0, 1], Extrapolation.CLAMP);
    const arrival = 1 - (1 - progress) ** 3;
    return { opacity: arrival, transform: [{ translateY: (1 - arrival) * 8 }] };
  });

  return (
    <Animated.View className={className} style={[{ aspectRatio: furniture.width / furniture.depth }, style]}>
      <Image accessible={false} source={furniture.image} className="size-full" resizeMode="contain" />
    </Animated.View>
  );
}

export function RoomLoading2D({ floorMaterial = defaultFloorMaterial }: { floorMaterial?: string | null }) {
  const texture = flooringFor(floorMaterial);
  const reducedMotion = useReducedMotion();
  const time = useSharedValue(reducedMotion ? 3600 : 0);
  useEffect(() => {
    if (reducedMotion) return;
    time.set(withRepeat(withTiming(3600, { duration: 3600, easing: Easing.linear }), -1));
    return () => cancelAnimation(time);
  }, [reducedMotion, time]);

  const floor = useAnimatedStyle(() => ({
    opacity: interpolate(time.get(), [0, 450, 3220, 3600], [0, 1, 1, 0], Extrapolation.CLAMP),
    transform: [{ scale: interpolate(time.get(), [0, 450], [0.96, 1], Extrapolation.CLAMP) }],
  }));

  return (
    <View accessible accessibilityRole="progressbar"
      accessibilityLabel={LABEL} accessibilityState={{ busy: true }}
      className="w-full items-center justify-center gap-2 px-3 py-4">
      <View className="aspect-square w-full max-w-44">
        <Animated.View className="absolute inset-1 overflow-hidden rounded-sm border-2 border-text-secondary bg-surface"
          style={reducedMotion ? undefined : floor}>
          <View className="absolute inset-0 flex-row flex-wrap" pointerEvents="none">
            {[0, 1, 2, 3].map(index => (
              <Image key={index} accessible={false} source={texture.image} className="h-1/2 w-1/2" />
            ))}
          </View>
          <RoomFurniture id="bed" start={500} time={time} className="absolute left-[9%] top-[9%] w-[24%]" />
          <RoomFurniture id="desk" start={1020} time={time} className="absolute right-[9%] top-[9%] w-[40%]" />
          <RoomFurniture id="sofa" start={1540} time={time} className="absolute bottom-[10%] right-[9%] w-[50%]" />
        </Animated.View>
      </View>
      <Text className="text-sm text-text-secondary">{LABEL}</Text>
    </View>
  );
}
