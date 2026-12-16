import { BlendColor, Canvas, CornerPathEffect, Group, Image, ImageShader, loadData, Path, RoundedRect, Skia, type SkImage } from '@shopify/react-native-skia';
import { useEffect, useState } from 'react';
import { Platform, Text, View } from 'react-native';
import {
  GestureDetector, GestureStateManager,
  useCompetingGestures, usePanGesture, useTapGesture, type NativeGesture,
} from 'react-native-gesture-handler';
import { useDerivedValue, useSharedValue, type SharedValue } from 'react-native-reanimated';
import { scheduleOnRN, scheduleOnUI } from 'react-native-worklets';
import { useCSSVariable } from 'uniwind';

import { RoomLoading2D } from '../components/RoomLoading2D';
import { flooringFor } from './flooring';
import { furnitureCatalog, type CatalogId, type FurniturePlacement } from './furniture-catalog';
import { fitRoom, furnitureFitsOutline, getRoomBounds, hitFurniture, keepInsideRoom, toRoomPoint } from './layout-geometry';
import type { RoomOpening } from './room-outline';
import { roomOpeningDrawings } from './opening-drawing';

export type RoomCanvasProps = {
  floorMaterial?: string | null;
  vertices: readonly { x: number; y: number }[];
  openings?: RoomOpening[];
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

function useLayoutImage(source: number) {
  const [loaded, setLoaded] = useState<{ source: number; image: SkImage | null }>();
  useEffect(() => {
    let active = true;
    void loadData(source, data => Skia.Image.MakeImageFromEncoded(data))
      .then(result => { if (active) setLoaded({ source, image: result }); })
      .catch(() => { if (active) setLoaded({ source, image: null }); });
    return () => { active = false; };
  }, [source]);
  return loaded?.source === source ? loaded.image : undefined;
}

type FurnitureImages = { image: SkImage | null; details: SkImage | null };

function useFurnitureImages(furniture: FurniturePlacement[]) {
  const [images, setImages] = useState<Partial<Record<CatalogId, FurnitureImages>>>({});
  useEffect(() => {
    const missing = [...new Set(furniture.map(item => item.catalog_id))].filter(id => !images[id]);
    if (!missing.length) return;
    let active = true;
    const load = (source: number) => loadData(source, data => Skia.Image.MakeImageFromEncoded(data))
      .catch(() => null);
    void Promise.all(missing.map(async id => {
      const asset = furnitureCatalog[id];
      const [image, details] = await Promise.all([load(asset.image), load(asset.details)]);
      return [id, { image, details }] as const;
    })).then(entries => {
      if (active) setImages(current => ({ ...current, ...Object.fromEntries(entries) }));
    });
    return () => { active = false; };
  }, [furniture, images]);
  return images;
}

function FurnitureSprite({ item, drag, pendingMoves, outline, image, details, scale }: {
  item: FurniturePlacement;
  drag: SharedValue<DragPosition | null>;
  pendingMoves: SharedValue<PendingMoves>;
  outline?: string;
  image: SkImage | null;
  details: SkImage | null;
  scale: number;
}) {
  const asset = furnitureCatalog[item.catalog_id];
  const tint = useCSSVariable(`--color-furniture-${item.color}`);
  const recolor = item.color !== asset.color && image && details && typeof tint === 'string';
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

export default function RoomCanvas({ floorMaterial, vertices, openings, furniture, appliedMove, scrollGesture, selectedId, onSelect, onMove }: RoomCanvasProps) {
  const [size, setSize] = useState({ width: 0, height: 0 });
  const [fill, wall, selection, doorColor, threshold] = useCSSVariable(['--color-surface', '--color-text-secondary', '--color-primary-dark', '--color-text-primary', '--color-border']);
  const floor = flooringFor(floorMaterial);
  const texture = useLayoutImage(floor.image);
  const images = useFurnitureImages(furniture);
  const bounds = getRoomBounds(vertices);
  const viewport = fitRoom(bounds, size.width, size.height);
  const hasImageError = furniture.some(item => {
    const asset = images[item.catalog_id];
    return asset?.image === null || (item.color !== furnitureCatalog[item.catalog_id].color && asset?.details === null);
  });
  const isReady = viewport.scale > 0 && furniture.every(item => images[item.catalog_id] !== undefined);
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
    enabled: isReady,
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
      if (!furnitureFitsOutline(adjusted, vertices)) return;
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
    enabled: isReady,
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
          {!isReady && (
            <View className="absolute inset-0 items-center justify-center">
              <RoomLoading2D floorMaterial={floorMaterial} />
            </View>
          )}
          {isReady && (
            <Canvas style={{ flex: 1 }} pointerEvents="none">
              <Group transform={[{ translateX: viewport.offsetX }, { translateY: viewport.offsetY }]}>
                <Group transform={[{ scale: viewport.scale }]}>
                  <Path path={roomPath} color={String(fill)}>
                    {texture && (
                      <ImageShader image={texture} tx="repeat" ty="repeat" fit="fill"
                        rect={{ x: 0, y: 0, width: floor.repeat, height: floor.repeat }} />
                    )}
                    <CornerPathEffect r={7} />
                  </Path>
                  <Path path={roomPath} color={String(wall)} strokeWidth={2 / viewport.scale} style="stroke">
                    <CornerPathEffect r={7} />
                  </Path>
                  {openings && roomOpeningDrawings(vertices, openings).map(({ opening, angle, mask, arc, path }, index) => (
                    <Group key={opening.id ?? index} transform={[{ translateX: opening.x }, { translateY: opening.y }]}>
                      <Group transform={[{ rotate: angle }]}>
                        {arc ? (
                          <>
                            <Path path={mask} color={String(threshold)} style="stroke" strokeWidth={2 / viewport.scale} />
                            <Path path={arc} color={String(doorColor)} opacity={0.45} style="stroke" strokeWidth={1 / viewport.scale} />
                          </>
                        ) : <Path path={mask} color={String(fill)} />}
                        <Path path={path} style="stroke" strokeWidth={1.6 / viewport.scale}
                          color={String(opening.structure_type === 'window' ? selection : doorColor)} />
                      </Group>
                    </Group>
                  ))}
                  {furniture.map(item => (
                    <FurnitureSprite
                      key={item.id}
                      item={item}
                      drag={drag}
                      pendingMoves={pendingMoves}
                      image={images[item.catalog_id]?.image ?? null}
                      details={images[item.catalog_id]?.details ?? null}
                      scale={viewport.scale}
                      outline={selectedId === item.id ? String(selection)
                        : images[item.catalog_id]?.image === null ? String(wall) : undefined}
                    />
                  ))}
                </Group>
              </Group>
            </Canvas>
          )}
          {isReady && hasImageError && (
            <View className="absolute inset-x-0 bottom-0 items-center" pointerEvents="none">
              <Text accessibilityRole="alert" className="rounded-md bg-surface px-2 text-center text-sm text-text-primary">
                一部の家具の画像を読み込めませんでした。
              </Text>
            </View>
          )}
          {/* Browsers reserve touch dragging only over the furniture, leaving the rest scrollable. */}
          {Platform.OS === 'web' && isReady && furniture.map(item => (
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
