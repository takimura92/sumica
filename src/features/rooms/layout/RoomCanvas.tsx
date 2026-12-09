import { Canvas, CornerPathEffect, Group, Image, Path, RoundedRect, useImage } from '@shopify/react-native-skia';
import { useEffect, useState } from 'react';
import { View } from 'react-native';
import {
  GestureDetector, GestureStateManager,
  useCompetingGestures, usePanGesture, useTapGesture,
} from 'react-native-gesture-handler';
import { useDerivedValue, useSharedValue, type SharedValue } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { useCSSVariable } from 'uniwind';

import { furnitureCatalog, type FurniturePlacement } from './furniture-catalog';
import { fitRoom, getRoomBounds, hitFurniture, keepInsideRoom, toRoomPoint } from './layout-geometry';

export type RoomCanvasProps = {
  vertices: readonly { x: number; y: number }[];
  furniture: FurniturePlacement[];
  selectedId: string | null;
  onSelect: (id: string | null) => void;
  onMove: (id: string, x: number, y: number) => void;
};

type DragPosition = Pick<FurniturePlacement, 'id' | 'x' | 'y'>;

function FurnitureSprite({ item, drag, outline, image, scale }: {
  item: FurniturePlacement;
  drag: SharedValue<DragPosition | null>;
  outline?: string;
  image: ReturnType<typeof useImage>;
  scale: number;
}) {
  const position = useDerivedValue(() => {
    const preview = drag.get();
    const { x, y } = preview?.id === item.id ? preview : item;
    return [{ translateX: x }, { translateY: y }];
  });
  const x = -item.width / 2;
  const y = -item.depth / 2;

  return (
    <Group transform={position}>
      <Group transform={[{ rotate: item.rotation * Math.PI / 180 }]}>
        <Image image={image} x={x} y={y} width={item.width} height={item.depth} fit="fill" />
        {outline && (
          <RoundedRect
            x={x - 3 / scale}
            y={y - 3 / scale}
            width={item.width + 6 / scale}
            height={item.depth + 6 / scale}
            r={7 / scale}
            color={outline}
            style="stroke"
            strokeWidth={2.5 / scale}
          />
        )}
      </Group>
    </Group>
  );
}

export default function RoomCanvas({ vertices, furniture, selectedId, onSelect, onMove }: RoomCanvasProps) {
  const [size, setSize] = useState({ width: 0, height: 0 });
  const [fill, wall, selection] = useCSSVariable(['--color-surface', '--color-text-secondary', '--color-primary-dark']);
  const images = {
    bed: useImage(furnitureCatalog.bed.image),
    desk: useImage(furnitureCatalog.desk.image),
    sofa: useImage(furnitureCatalog.sofa.image),
  };
  const bounds = getRoomBounds(vertices);
  const viewport = fitRoom(bounds, size.width, size.height);
  const roomPath = `M ${vertices.map(({ x, y }) => `${x} ${y}`).join(' L ')} Z`;
  const placements = useSharedValue(furniture);
  const start = useSharedValue<FurniturePlacement | null>(null);
  const drag = useSharedValue<DragPosition | null>(null);

  useEffect(() => {
    placements.set(furniture);
    drag.set(null);
  }, [drag, furniture, placements]);

  const pan = usePanGesture({
    minDistance: 4,
    maxPointers: 1,
    onBegin: (event) => {
      'worklet';
      const item = hitFurniture(placements.get(), toRoomPoint(event.x, event.y, viewport));
      start.set(item);
      if (!item) GestureStateManager.fail(event.handlerTag);
    },
    onActivate: () => {
      'worklet';
      const item = start.get();
      if (item) scheduleOnRN(onSelect, item.id);
    },
    onUpdate: ({ translationX, translationY }) => {
      'worklet';
      const item = start.get();
      if (!item) return;
      const adjusted = keepInsideRoom({
        ...item, x: item.x + translationX / viewport.scale, y: item.y + translationY / viewport.scale,
      }, bounds);
      drag.set({ id: item.id, x: adjusted.x, y: adjusted.y });
    },
    onDeactivate: ({ canceled }) => {
      'worklet';
      const position = drag.get();
      if (!canceled && position) {
        placements.set(placements.get().map(item => item.id === position.id ? { ...item, ...position } : item));
        scheduleOnRN(onMove, position.id, position.x, position.y);
      } else {
        drag.set(null);
      }
      start.set(null);
    },
  });
  const tap = useTapGesture({
    onDeactivate: ({ canceled, x, y }) => {
      'worklet';
      if (canceled) return;
      const item = hitFurniture(placements.get(), toRoomPoint(x, y, viewport));
      scheduleOnRN(onSelect, item?.id ?? null);
    },
  });
  const gesture = useCompetingGestures(pan, tap);

  return (
    <View className="aspect-square w-full">
      <GestureDetector gesture={gesture}>
          <View
            className="flex-1"
            onLayout={({ nativeEvent: { layout: { width, height } } }) => setSize({ width, height })}
          >
            {viewport.scale > 0 && (
              <Canvas style={{ flex: 1 }} pointerEvents="none">
                <Group transform={[{ translateX: viewport.offsetX }, { translateY: viewport.offsetY }]}>
                  <Group transform={[{ scale: viewport.scale }]}>
                    <Path path={roomPath} color={String(fill)}>
                      <CornerPathEffect r={7} />
                    </Path>
                    <Path path={roomPath} color={String(wall)} strokeWidth={2 / viewport.scale} style="stroke">
                      <CornerPathEffect r={7} />
                    </Path>
                    {furniture.map(item => (
                      <FurnitureSprite
                        key={item.id}
                        item={item}
                        drag={drag}
                        image={images[item.catalog_id]}
                        scale={viewport.scale}
                        outline={selectedId === item.id ? String(selection) : undefined}
                      />
                    ))}
                  </Group>
                </Group>
              </Canvas>
            )}
          </View>
      </GestureDetector>
    </View>
  );
}
