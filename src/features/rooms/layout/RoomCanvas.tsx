import { BlendColor, Canvas, CornerPathEffect, Group, Image, Path, RoundedRect, useImage } from '@shopify/react-native-skia';
import { useEffect, useState } from 'react';
import { Platform, View } from 'react-native';
import {
  GestureDetector, GestureStateManager,
  useCompetingGestures, usePanGesture, useTapGesture, type NativeGesture,
} from 'react-native-gesture-handler';
import { useDerivedValue, useSharedValue, type SharedValue } from 'react-native-reanimated';
import { scheduleOnRN, scheduleOnUI } from 'react-native-worklets';
import { useCSSVariable } from 'uniwind';

import { furnitureCatalog, type FurniturePlacement } from './furniture-catalog';
import { fitRoom, getRoomBounds, hitFurniture, keepInsideRoom, toRoomPoint } from './layout-geometry';

export type RoomCanvasProps = {
  vertices: readonly { x: number; y: number }[];
  furniture: FurniturePlacement[];
  appliedMove: number;
  scrollGesture: NativeGesture | undefined;
  selectedId: string | null;
  onSelect: (id: string | null) => void;
  onMove: (id: string, x: number, y: number, sequence: number) => void;
};

type DragPosition = Pick<FurniturePlacement, 'id' | 'x' | 'y'>;
type PendingMoves = Record<string, (DragPosition & { sequence: number }) | undefined>;

// On web, updates to the composed handlers can overwrite the detector's touchAction.
type CanvasTouchConfig = { touchAction?: 'pan-y' };
const canvasTouchAction = Platform.OS === 'web' ? 'pan-y' : undefined;

function FurnitureSprite({ item, drag, pendingMoves, outline, scale }: {
  item: FurniturePlacement;
  drag: SharedValue<DragPosition | null>;
  pendingMoves: SharedValue<PendingMoves>;
  outline?: string;
  scale: number;
}) {
  const asset = furnitureCatalog[item.catalog_id];
  const image = useImage(asset.image);
  const details = useImage(asset.details);
  const tint = useCSSVariable(`--color-furniture-${item.color}`);
  const recolor = item.color !== asset.color && details && typeof tint === 'string';
  const position = useDerivedValue(() => {
    const preview = drag.get();
    const { x, y } = preview?.id === item.id ? preview : pendingMoves.get()[item.id] ?? item;
    return [{ translateX: x }, { translateY: y }];
  });
  const x = -item.width / 2;
  const y = -item.depth / 2;
  const frame = { x, y, width: item.width, height: item.depth };

  return (
    <Group transform={position}>
      <Group transform={[{ rotate: item.rotation * Math.PI / 180 }]}>
        <Image image={image} {...frame} fit="fill">
          {recolor && <BlendColor color={tint} mode="srcIn" />}
        </Image>
        {recolor && <Image image={details} {...frame} fit="fill" />}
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

export default function RoomCanvas({ vertices, furniture, appliedMove, scrollGesture, selectedId, onSelect, onMove }: RoomCanvasProps) {
  const [size, setSize] = useState({ width: 0, height: 0 });
  const [fill, wall, selection] = useCSSVariable(['--color-surface', '--color-text-secondary', '--color-primary-dark']);
  const bounds = getRoomBounds(vertices);
  const viewport = fitRoom(bounds, size.width, size.height);
  const roomPath = `M ${vertices.map(({ x, y }) => `${x} ${y}`).join(' L ')} Z`;
  const placements = useSharedValue(furniture);
  const start = useSharedValue<FurniturePlacement | null>(null);
  const drag = useSharedValue<DragPosition | null>(null);
  const pendingMoves = useSharedValue<PendingMoves>({});
  const moveSequence = useSharedValue(appliedMove);

  useEffect(() => {
    // Props acknowledge completed moves separately from the drag in progress.
    scheduleOnUI(() => {
      'worklet';
      const pending = pendingMoves.get();
      const unacknowledged: PendingMoves = {};
      placements.set(furniture.map(item => {
        const move = pending[item.id];
        if (!move || move.sequence <= appliedMove) return item;
        unacknowledged[item.id] = move;
        return { ...item, x: move.x, y: move.y };
      }));
      pendingMoves.set(unacknowledged);
    });
  }, [appliedMove, furniture, pendingMoves, placements]);

  const panConfig: Parameters<typeof usePanGesture>[0] & CanvasTouchConfig = {
    touchAction: canvasTouchAction,
    block: scrollGesture,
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
        const sequence = moveSequence.get() + 1;
        moveSequence.set(sequence);
        pendingMoves.set({ ...pendingMoves.get(), [position.id]: { ...position, sequence } });
        placements.set(placements.get().map(item => item.id === position.id ? { ...item, ...position } : item));
        scheduleOnRN(onMove, position.id, position.x, position.y, sequence);
      }
      drag.set(null);
      start.set(null);
    },
  };
  const tapConfig: Parameters<typeof useTapGesture>[0] & CanvasTouchConfig = {
    touchAction: canvasTouchAction,
    onDeactivate: ({ canceled, x, y }) => {
      'worklet';
      if (canceled) return;
      const item = hitFurniture(placements.get(), toRoomPoint(x, y, viewport));
      scheduleOnRN(onSelect, item?.id ?? null);
    },
  };
  const gesture = useCompetingGestures(usePanGesture(panConfig), useTapGesture(tapConfig));

  return (
    <View className="aspect-square w-full">
      <GestureDetector gesture={gesture} touchAction="pan-y">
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
                      pendingMoves={pendingMoves}
                      scale={viewport.scale}
                      outline={selectedId === item.id ? String(selection) : undefined}
                    />
                  ))}
                </Group>
              </Group>
            </Canvas>
          )}
          {/* Browsers reserve touch dragging only over the furniture, leaving the rest scrollable. */}
          {Platform.OS === 'web' && viewport.scale > 0 && furniture.map(item => (
            <View
              key={item.id}
              className="absolute touch-none"
              style={{
                left: viewport.offsetX + (item.x - item.width / 2) * viewport.scale,
                top: viewport.offsetY + (item.y - item.depth / 2) * viewport.scale,
                width: item.width * viewport.scale,
                height: item.depth * viewport.scale,
                transform: [{ rotate: `${item.rotation}deg` }],
              }}
            />
          ))}
        </View>
      </GestureDetector>
    </View>
  );
}
