import { useState } from 'react';
import { Image, Pressable, Text, View } from 'react-native';
import { GestureDetector, usePanGesture, type NativeGesture } from 'react-native-gesture-handler';
import Animated, { useAnimatedStyle, useSharedValue } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import { Skeleton, SkeletonBlock } from '../../../components/Skeleton';
import { furnitureCatalog, type CatalogId } from './furniture-catalog';

type PickerProps = {
  scrollGesture: NativeGesture | undefined;
  onAdd: (id: CatalogId) => void;
  onDrop: (id: CatalogId, windowX: number, windowY: number) => void;
};

const catalogIds = Object.keys(furnitureCatalog) as CatalogId[];

function FurnitureThumbnail({ id, onAdd, onDrop, scrollGesture }: PickerProps & { id: CatalogId }) {
  const { image, name, width, depth } = furnitureCatalog[id];
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const isReady = status === 'ready';
  const offset = useSharedValue({ x: 0, y: 0 });
  const dragging = useSharedValue(false);
  const didDrag = useSharedValue(false);
  const pan = usePanGesture({
    enabled: isReady,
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
    <Animated.View style={tileStyle}>
      <GestureDetector gesture={pan} touchAction="none">
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={isReady ? `${name}を部屋の中央に追加`
            : status === 'loading' ? `${name}の画像を読み込んでいます` : `${name}の画像を読み込めませんでした`}
          accessibilityState={{ disabled: !isReady, busy: status === 'loading' }}
          disabled={!isReady}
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
          <Image source={image} resizeMode="contain"
            className={isReady ? 'size-full' : 'size-full opacity-0'} pointerEvents="none"
            onLoad={() => setStatus('ready')} onError={() => setStatus('error')} />
          {status === 'loading' && (
            <View className="absolute inset-0 items-center justify-center" pointerEvents="none">
              <Skeleton label={`${name}の画像を読み込んでいます`}>
                <SkeletonBlock className={width < depth ? 'h-12 w-6' : 'h-6 w-12'} />
              </Skeleton>
            </View>
          )}
          {status === 'error' && (
            <View className="absolute inset-0 items-center justify-center px-1" pointerEvents="none">
              <Text className="text-center text-xs text-text-secondary">画像なし</Text>
            </View>
          )}
        </Pressable>
      </GestureDetector>
      {isReady && (
        <Animated.View className="absolute inset-0 p-2" pointerEvents="none" style={previewStyle}>
          <Image source={image} resizeMode="contain" className="size-full" />
        </Animated.View>
      )}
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
