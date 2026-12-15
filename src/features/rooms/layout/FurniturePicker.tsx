import { Image, Pressable, Text, View } from 'react-native';
import { GestureDetector, usePanGesture, type NativeGesture } from 'react-native-gesture-handler';
import Animated, { useAnimatedStyle, useSharedValue } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import { furnitureCatalog, type CatalogId } from './furniture-catalog';

type PickerProps = {
  scrollGesture: NativeGesture | undefined;
  onAdd: (id: CatalogId) => void;
  onDrop: (id: CatalogId, windowX: number, windowY: number) => void;
};

const catalogIds = Object.keys(furnitureCatalog) as CatalogId[];

function FurnitureThumbnail({ id, onAdd, onDrop, scrollGesture }: PickerProps & { id: CatalogId }) {
  const { image, name } = furnitureCatalog[id];
  const offset = useSharedValue({ x: 0, y: 0 });
  const dragging = useSharedValue(false);
  const didDrag = useSharedValue(false);
  const pan = usePanGesture({
    block: scrollGesture,
    minDistance: 5,
    maxPointers: 1,
    onActivate: () => {
      'worklet';
      didDrag.set(true);
      dragging.set(true);
    },
    onUpdate: event => { 'worklet'; offset.set({ x: event.translationX, y: event.translationY }); },
    onDeactivate: event => {
      'worklet';
      offset.set({ x: 0, y: 0 });
      dragging.set(false);
      if (!event.canceled) scheduleOnRN(onDrop, id, event.absoluteX, event.absoluteY);
    },
  });
  const tileStyle = useAnimatedStyle(() => ({ zIndex: dragging.get() ? 1 : 0 }));
  const previewStyle = useAnimatedStyle(() => ({
    opacity: dragging.get() ? 1 : 0,
    transform: [{ translateX: offset.get().x }, { translateY: offset.get().y }],
  }));

  return (
    <Animated.View className="w-18 gap-1" style={tileStyle}>
      <View className="size-18">
        <GestureDetector gesture={pan} touchAction="none">
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`${name}を部屋の中央に追加`}
            className="size-18 items-center justify-center rounded-lg border border-border bg-surface p-2 active:bg-primary-light"
            onPressIn={() => {
              if (!dragging.get()) didDrag.set(false);
            }}
            onPress={() => {
              if (didDrag.get()) {
                didDrag.set(false);
                return;
              }
              onAdd(id);
            }}
          >
            <Image source={image} resizeMode="contain" className="size-full" pointerEvents="none" />
          </Pressable>
        </GestureDetector>
        <Animated.View className="absolute inset-0 p-2" pointerEvents="none" style={previewStyle}>
          <Image source={image} resizeMode="contain" className="size-full" />
        </Animated.View>
      </View>
      <Text className="text-center text-xs text-text-primary">{name}</Text>
    </Animated.View>
  );
}

export function FurniturePicker({ onAdd, onDrop, scrollGesture }: PickerProps) {
  return (
    <View className="z-10 flex-row flex-wrap gap-2">
      {catalogIds.map(id => (
        <FurnitureThumbnail key={id} id={id} onAdd={onAdd} onDrop={onDrop} scrollGesture={scrollGesture} />
      ))}
    </View>
  );
}
