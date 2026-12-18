import CircleAlert from 'lucide-react-native/icons/circle-alert';
import { useId, useLayoutEffect, useRef, useState } from 'react';
import { Platform, Pressable, View, type DimensionValue } from 'react-native';
import Animated, { cancelAnimation, Easing, ReduceMotion, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import Svg, { Defs, G, Image as SvgImage, Path, Pattern } from 'react-native-svg';
import { useCSSVariable } from 'uniwind';

import { flooringFor } from './flooring';
import { FurniturePreview } from './FurnitureColorPicker';
import type { FurniturePlacement } from './furniture-catalog';
import { fitRoom, getRoomBounds, hitFurniture, toRoomPoint } from './layout-geometry';
import { OpeningDragHandle } from './OpeningDragHandle';
import { roomOpeningDrawings } from './opening-drawing';
import { roomWalls, type RoomOpening, type RoomPoint } from './room-outline';

type WallDrag = {
  onStart: (index: number) => void;
  onMove: (distance: number) => void;
  onEnd: (commit: boolean) => void;
};

const FRAME_SIZE = 124;
const SETTLE_MOTION = { duration: 260, easing: Easing.out(Easing.cubic), reduceMotion: ReduceMotion.System };

function WallHandle({ index, x, y, vertical, selected, onBegin, onMove, onFinish }: {
  index: number;
  x: DimensionValue;
  y: DimensionValue;
  vertical: boolean;
  selected: boolean;
  onBegin: (index: number) => number;
  onMove: WallDrag['onMove'];
  onFinish: WallDrag['onEnd'];
}) {
  const start = useRef<{ coordinate: number; unitsPerPixel: number } | null>(null);

  function finish(commit: boolean) {
    if (!start.current) return;
    start.current = null;
    onFinish(commit);
  }

  return (
    <View
      onStartShouldSetResponder={() => true}
      onResponderTerminationRequest={() => false}
      onResponderGrant={({ nativeEvent }) => {
        start.current = { coordinate: vertical ? nativeEvent.pageX : nativeEvent.pageY, unitsPerPixel: onBegin(index) };
        return true;
      }}
      onResponderMove={({ nativeEvent }) => {
        if (!start.current) return;
        const coordinate = vertical ? nativeEvent.pageX : nativeEvent.pageY;
        onMove((coordinate - start.current.coordinate) * start.current.unitsPerPixel);
      }}
      onResponderRelease={() => finish(true)}
      onResponderTerminate={() => finish(false)}
      accessible accessibilityRole="button" accessibilityLabel={`壁 ${index + 1} の移動ハンドル`}
      accessibilityState={{ selected }} accessibilityActions={[{ name: 'activate' }]}
      onAccessibilityAction={() => { onBegin(index); onFinish(true); }}
      className="absolute size-11 items-center justify-center touch-none"
      style={{ left: x, top: y, marginLeft: -22, marginTop: -22 }}
    >
      <View className={selected ? 'rounded-full bg-primary-dark' : 'rounded-full border border-primary-dark bg-surface'}
        style={{ width: vertical ? 7 : 24, height: vertical ? 24 : 7 }} />
    </View>
  );
}

export function RoomOutlinePreview({ floorMaterial, vertices, openings = [], furniture = [], warningIds, selectedWall = -1, drag, onWallPress, onOpeningPress, onOpeningDrop, onFurniturePress, thumbnail = false, frameless = false }: {
  warningIds?: ReadonlySet<string>;
  floorMaterial?: string | null;
  vertices: RoomPoint[];
  openings?: RoomOpening[];
  furniture?: FurniturePlacement[];
  selectedWall?: number;
  drag?: WallDrag;
  onWallPress?: (index: number, position: number) => void;
  onOpeningPress?: (index: number) => void;
  onOpeningDrop?: (index: number, point: RoomPoint, tolerance: number) => void;
  onFurniturePress?: (furnitureId: string) => void;
  thumbnail?: boolean;
  frameless?: boolean;
}) {
  const [width, setWidth] = useState(0);
  const danger = useCSSVariable('--color-danger');
  const [surface, windowColor, doorColor, threshold] = useCSSVariable(['--color-surface', '--color-primary-dark', '--color-text-primary', '--color-border']);
  const [dragging, setDragging] = useState(false);
  const [openingDraft, setOpeningDraft] = useState<{ index: number; point: RoomPoint } | null>(null);
  const openingDraftRef = useRef<typeof openingDraft>(null);
  const editable = drag !== undefined;
  const frameSize = editable ? 111 : FRAME_SIZE;
  const padding = (FRAME_SIZE - frameSize) / 2;
  const isHighlighted = (index: number) => selectedWall === index || !!onWallPress;
  const wallThickness = (index: number) => isHighlighted(index) ? 3 : thumbnail ? 1 : 2;
  const openingDrawings = roomOpeningDrawings(vertices, openings);
  const previewPoints = frameless ? [...vertices, ...openingDrawings.flatMap(({ frameCorners }) => frameCorners)] : vertices;
  const target = fitRoom(getRoomBounds(previewPoints), frameSize, frameSize, frameless ? 6 : 12);
  const [initialFrame] = useState(target);
  // Geometry uses a stable frame while the animated transform brings the whole plan back into view.
  const base = editable ? initialFrame : target;
  const camera = useSharedValue([padding + target.offsetX, padding + target.offsetY, target.scale]);
  useLayoutEffect(() => {
    if (editable && !dragging) {
      camera.set(withTiming([padding + target.offsetX, padding + target.offsetY, target.scale], SETTLE_MOTION));
    }
  }, [camera, dragging, editable, padding, target.offsetX, target.offsetY, target.scale]);
  const motionStyle = useAnimatedStyle(() => {
    const [x, y, scale] = camera.get();
    const relativeScale = scale / base.scale;
    return {
      transformOrigin: 'top left',
      transform: [
        { translateX: (x - (padding + base.offsetX) * relativeScale) * width / FRAME_SIZE },
        { translateY: (y - (padding + base.offsetY) * relativeScale) * width / FRAME_SIZE },
        { scale: relativeScale },
      ],
    };
  });
  const xPosition = (x: number) => `${(padding + base.offsetX + x * base.scale) / FRAME_SIZE * 100}%` as const;
  const yPosition = (y: number) => `${(padding + base.offsetY + y * base.scale) / FRAME_SIZE * 100}%` as const;
  const distance = (value: number) => `${value * base.scale / FRAME_SIZE * 100}%` as const;
  const patternId = 'floor' + useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const bounds = getRoomBounds(vertices);
  const floor = flooringFor(floorMaterial);
  const path = 'M ' + vertices.map(({ x, y }) => x + ' ' + y).join(' L ') + ' Z';

  function begin(index: number) {
    cancelAnimation(camera);
    const scale = camera.get()[2];
    setDragging(true);
    drag?.onStart(index);
    return FRAME_SIZE / (width * scale);
  }

  function endDrag(commit: boolean) {
    drag?.onEnd(commit);
    setDragging(false);
  }

  function moveOpening(index: number, dx: number, dy: number) {
    const unitsPerPixel = FRAME_SIZE / (width * base.scale);
    const opening = openings[index];
    const next = { index, point: { x: opening.x + dx * unitsPerPixel, y: opening.y + dy * unitsPerPixel } };
    openingDraftRef.current = next;
    setOpeningDraft(next);
  }

  function finishOpening(commit: boolean) {
    const draft = openingDraftRef.current;
    openingDraftRef.current = null;
    setOpeningDraft(null);
    if (commit && draft) onOpeningDrop?.(draft.index, draft.point, 28 * FRAME_SIZE / (width * base.scale));
  }

  return (
    <View className={thumbnail ? 'size-12' : frameless ? 'aspect-square w-full overflow-hidden' : 'aspect-square w-full overflow-hidden rounded-2xl border border-border bg-background'}
      onLayout={thumbnail ? undefined : event => setWidth(event.nativeEvent.layout.width)}>
      <Animated.View className="absolute inset-0" style={editable ? motionStyle : undefined}>
        <View className="absolute" pointerEvents="none" style={{
          left: xPosition(bounds.x), top: yPosition(bounds.y),
          width: distance(bounds.width), height: distance(bounds.depth),
        }}>
          <Svg width="100%" height="100%" preserveAspectRatio="none"
            viewBox={`${bounds.x} ${bounds.y} ${bounds.width} ${bounds.depth}`}>
            <Defs>
              <Pattern id={patternId} patternUnits="userSpaceOnUse" width={floor.repeat} height={floor.repeat}>
                <SvgImage href={floor.image} width={floor.repeat} height={floor.repeat} />
              </Pattern>
            </Defs>
            <Path d={path} fill={String(surface)} />
            <Path d={path} fill={`url(#${patternId})`} />
          </Svg>
        </View>
        {roomWalls(vertices).map(({ start, end, length }, index) => {
          const vertical = start.x === end.x;
          const thickness = wallThickness(index);
          return (
            <View key={index} className={isHighlighted(index) ? 'absolute bg-primary-dark' : 'absolute bg-text-secondary'} style={{
              left: xPosition(Math.min(start.x, end.x)), top: yPosition(Math.min(start.y, end.y)),
              transform: vertical ? [{ translateX: -thickness / 2 }] : [{ translateY: -thickness / 2 }],
              width: vertical ? thickness : distance(length), height: vertical ? distance(length) : thickness,
            }} />
          );
        })}
        {openings.length > 0 && (
          <View className="absolute inset-0" pointerEvents="none">
            <Svg width="100%" height="100%" viewBox={`0 0 ${FRAME_SIZE} ${FRAME_SIZE}`}>
              {openingDrawings.map(({ opening, wallIndex, angle, mask, arc, path }, index) => {
                const preview = openings[openingDraft?.index ?? -1] === opening ? openingDraft : null;
                const { x, y } = preview?.point ?? opening;
                return <G key={opening.id ?? index} opacity={preview ? 0.65 : 1} transform={`translate(${padding + base.offsetX} ${padding + base.offsetY}) scale(${base.scale}) translate(${x} ${y}) rotate(${angle * 180 / Math.PI})`}>
                  {arc ? (
                    <>
                      {!preview && width > 0 && <Path d={mask} fill="none" stroke={String(threshold)}
                        strokeWidth={wallThickness(wallIndex) * FRAME_SIZE / (width * base.scale)} />}
                      <Path d={arc} fill="none" stroke={String(doorColor)} opacity={0.45} strokeWidth={0.4 / base.scale} />
                    </>
                  ) : !preview && <Path d={mask} fill={String(surface)} />}
                  <Path d={path} fill="none" stroke={String(opening.structure_type === 'window' ? windowColor : doorColor)} strokeWidth={0.65 / base.scale} />
                </G>;
              })}
            </Svg>
          </View>
        )}
        {furniture.length > 0 && (
          <View className="absolute inset-0" pointerEvents={onFurniturePress ? 'box-none' : 'none'}>
            {furniture.map(item => {
              const position = {
                left: xPosition(item.x - item.width / 2),
                top: yPosition(item.y - item.depth / 2),
                width: distance(item.width),
                height: distance(item.depth),
                transform: [{ rotate: `${item.rotation}deg` }],
              };
              const preview = <FurniturePreview item={item} resizeMode="stretch" />;
              return onFurniturePress ? (
                <Pressable key={item.id} accessibilityRole="button" accessibilityLabel={`${item.name}の清掃を記録${warningIds?.has(item.id) ? '、優先して掃除' : ''}`}
                  className="absolute active:opacity-75" style={position}
                  onPress={() => onFurniturePress(item.id)}>
                  {preview}
                </Pressable>
              ) : (
                <View key={item.id} accessible accessibilityLabel={item.name} className="absolute" style={position}>
                  {preview}
                </View>
              );
            })}
            {/* Keep individual buttons for keyboard and screen reader activation. */}
            {onFurniturePress && width > 0 && (
              <Pressable
                accessible={false}
                focusable={false}
                tabIndex={-1}
                className="absolute inset-0"
                onPress={({ nativeEvent }) => {
                  const webEvent = nativeEvent as typeof nativeEvent & { offsetX?: number; offsetY?: number };
                  const x = Platform.OS === 'web' ? webEvent.offsetX : nativeEvent.locationX;
                  const y = Platform.OS === 'web' ? webEvent.offsetY : nativeEvent.locationY;
                  if (x === undefined || y === undefined) return;
                  const factor = FRAME_SIZE / width;
                  const point = toRoomPoint(x * factor - padding, y * factor - padding, base);
                  const hit = hitFurniture(furniture, point);
                  if (hit) onFurniturePress(hit.id);
                }}
              />
            )}
            {warningIds && furniture.filter(item => warningIds.has(item.id)).map(item => (
              <Pressable key={'alert-' + item.id} accessible={false} focusable={false} tabIndex={-1}
                disabled={!onFurniturePress} onPress={() => onFurniturePress?.(item.id)}
                className="absolute -ml-2.5 -mt-2.5 rounded-full bg-surface"
                style={{ left: xPosition(item.x), top: yPosition(item.y) }}>
                <CircleAlert size={20} color={String(danger)} />
              </Pressable>
            ))}
          </View>
        )}
        {drag && width > 0 && roomWalls(vertices).map(({ start, end }, index) => (
          <WallHandle key={index} index={index} x={xPosition((start.x + end.x) / 2)} y={yPosition((start.y + end.y) / 2)}
            vertical={start.x === end.x} selected={selectedWall === index} onBegin={begin} onMove={drag.onMove} onFinish={endDrag} />
        ))}
        {onWallPress && width > 0 && roomWalls(vertices).map(({ start, end, length }, index) => {
          const vertical = start.x === end.x;
          const forward = vertical ? end.y > start.y : end.x > start.x;
          const wallPixels = length * base.scale / FRAME_SIZE * width;
          return (
            <Pressable key={index} accessibilityRole="button" accessibilityLabel={`壁 ${index + 1} に配置`}
              className="absolute rounded-md active:bg-primary-light/50"
              style={{ left: xPosition(Math.min(start.x, end.x)), top: yPosition(Math.min(start.y, end.y)),
                width: vertical ? 28 : distance(length), height: vertical ? distance(length) : 28,
                marginTop: vertical ? 0 : -13, marginLeft: vertical ? -13 : 0 }}
              onPress={({ nativeEvent }) => {
                const webEvent = nativeEvent as typeof nativeEvent & { offsetX?: number; offsetY?: number; detail?: number };
                const location = Platform.OS === 'web'
                  ? (webEvent.detail === 0 ? undefined : vertical ? webEvent.offsetY : webEvent.offsetX)
                  : (vertical ? nativeEvent.locationY : nativeEvent.locationX);
                const position = location === undefined ? 50 : Math.min(100, Math.max(0, location / wallPixels * 100));
                onWallPress(index, forward ? position : 100 - position);
              }} />
          );
        })}
        {onOpeningPress && !onWallPress && width > 0 && openings.map((opening, index) => (
          <OpeningDragHandle key={opening.id ?? index} label={`${opening.structure_type === 'window' ? '窓' : 'ドア'} ${index + 1} を調整`}
            left={xPosition(opening.x)} top={yPosition(opening.y)} onTap={() => onOpeningPress(index)}
            onDrag={(dx, dy) => moveOpening(index, dx, dy)} onFinish={finishOpening} />
        ))}
      </Animated.View>
    </View>
  );
}
