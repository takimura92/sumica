import { useRef, useState } from 'react';
import { Pressable, Text, View } from 'react-native';

import type { FurniturePlacement } from './furniture-catalog';
import { RoomOutlinePreview } from './RoomOutlinePreview';
import { getRoomBounds } from './layout-geometry';
import { doorSwingFits, locateOpening, moveRoomWall, roomWalls, sameRoomShape, type RoomOpening, type RoomPoint } from './room-outline';
import { ROOM_SHAPE_PRESETS } from './room-shape-presets';

type Outline = { vertices: RoomPoint[]; openings: RoomOpening[]; wall: number };
type ShapePreset = typeof ROOM_SHAPE_PRESETS[number];
type Draft = Outline & { presetId?: ShapePreset['id'] };

export function RoomOutlineEditor({ floorMaterial, initialOutline, furniture = [], furnitureReferenceVertices, dragging, previouslyRemovedCount, onChange, onDraggingChange, onCancel }: {
  floorMaterial: string;
  initialOutline: Outline;
  furniture?: FurniturePlacement[];
  furnitureReferenceVertices: RoomPoint[] | null;
  dragging: boolean;
  previouslyRemovedCount: number;
  onChange: (outline: Outline, removedCount: number) => void;
  onDraggingChange: (dragging: boolean) => void;
  onCancel: () => void;
}) {
  const [outline, setOutline] = useState<Draft>(() => ({
    ...initialOutline,
    presetId: ROOM_SHAPE_PRESETS.find(({ vertices }) => vertices.length === initialOutline.vertices.length &&
      vertices.every(({ x, y }, index) => x === initialOutline.vertices[index].x && y === initialOutline.vertices[index].y))?.id,
  }));
  const [history, setHistory] = useState<Draft[]>([]);
  const [initialRemovedCount] = useState(previouslyRemovedCount);
  const dragStart = useRef<Draft | null>(null);
  const latestDrag = useRef<Draft | null>(null);
  function attachedOpeningsFor(draft: Outline) {
    const walls = roomWalls(draft.vertices);
    return draft.openings.filter(opening => {
      const wallIndex = locateOpening(walls, opening);
      return wallIndex >= 0 && (opening.structure_type !== 'door' || doorSwingFits(walls, wallIndex, opening));
    });
  }

  const attachedOpenings = attachedOpeningsFor(outline);
  const removedCount = outline.openings.length - attachedOpenings.length;
  const visibleFurniture = sameRoomShape(outline.vertices, furnitureReferenceVertices) ? furniture : [];

  function updateDraft(draft: Draft) {
    setOutline(draft);
    const attached = attachedOpeningsFor(draft);
    onChange({ ...draft, openings: attached }, draft.openings.length - attached.length);
  }

  function beginDrag(index: number) {
    const start = { ...outline, wall: index };
    dragStart.current = start;
    onDraggingChange(true);
    latestDrag.current = start;
    setOutline(start);
  }

  function moveDrag(distance: number) {
    const start = dragStart.current;
    if (!start) return;
    const offset = Math.round(distance / 10) * 10;
    if (offset === 0) {
      latestDrag.current = start;
      setOutline(start);
      return;
    }
    const vertices = moveRoomWall(start.vertices, start.wall, offset);
    if (!vertices) return;
    const walls = roomWalls(start.vertices);
    const wall = walls[start.wall];
    const axis = wall.start.x === wall.end.x ? 'x' : 'y';
    const openings = start.openings.map(opening => locateOpening(walls, opening) === start.wall
      ? { ...opening, [axis]: opening[axis] + offset }
      : opening);
    latestDrag.current = { ...start, vertices, openings, presetId: undefined };
    setOutline(latestDrag.current);
  }

  function endDrag(commit: boolean) {
    const start = dragStart.current;
    const latest = latestDrag.current;
    dragStart.current = null;
    latestDrag.current = null;
    onDraggingChange(false);
    if (!start) return;
    if (!commit || !latest) setOutline(start);
    else if (sameRoomShape(latest.vertices, start.vertices)) setOutline(latest);
    else {
      setHistory(items => [...items, start]);
      updateDraft(latest);
    }
  }

  function selectPreset(preset: ShapePreset) {
    if (dragStart.current || preset.id === outline.presetId) return;
    const { x, y } = getRoomBounds(outline.vertices);
    setHistory(items => [...items, outline]);
    updateDraft({
      ...outline,
      vertices: preset.vertices.map(point => ({ x: x + point.x, y: y + point.y })),
      wall: 0,
      presetId: preset.id,
    });
  }

  function undo() {
    if (dragStart.current) return;
    const previous = history.at(-1);
    if (!previous) return;
    updateDraft(previous);
    setHistory(items => items.slice(0, -1));
  }

  return (
    <View className="gap-3">
      <View className="flex-row flex-wrap gap-2">
        {ROOM_SHAPE_PRESETS.map(preset => {
          const selected = outline.presetId === preset.id;
          return (
            <Pressable key={preset.id} accessibilityRole="button" accessibilityState={{ selected, disabled: dragging }} disabled={dragging} onPress={() => selectPreset(preset)}
              className={`w-[31%] grow items-center rounded-xl border px-2 pb-2 pt-1 ${selected
                ? 'border-primary-dark bg-primary-light' : 'border-border bg-surface'}`}>
              <RoomOutlinePreview floorMaterial={floorMaterial} vertices={preset.vertices} thumbnail />
              <Text className={selected ? 'text-sm font-semibold text-primary-dark' : 'text-sm text-text-primary'}>{preset.label}</Text>
            </Pressable>
          );
        })}
      </View>
      <Text className="text-sm text-text-secondary">形を選び、プレビューの壁のハンドルをドラッグして調整します。</Text>
      <RoomOutlinePreview floorMaterial={floorMaterial} vertices={outline.vertices} openings={attachedOpenings} furniture={visibleFurniture} selectedWall={outline.wall}
        drag={{ onStart: beginDrag, onMove: moveDrag, onEnd: endDrag }} />
      {initialRemovedCount + removedCount > 0 && (
        <Text accessibilityRole="alert" className="text-sm text-text-primary">新しい外周に収まらない窓・ドアが{initialRemovedCount + removedCount}件あります。保存すると削除されます。</Text>
      )}
      <View className="flex-row flex-wrap gap-2">
        <OutlineAction label="元に戻す" onPress={undo} disabled={dragging || history.length === 0} />
        <OutlineAction label="キャンセル" onPress={onCancel} disabled={dragging} />
      </View>
    </View>
  );
}

function OutlineAction({ label, onPress, disabled = false }: { label: string; onPress: () => void; disabled?: boolean }) {
  return (
    <Pressable accessibilityRole="button" accessibilityState={{ disabled }} disabled={disabled} onPress={onPress}
      className="min-h-11 justify-center rounded-xl border border-border bg-surface px-3">
      <Text className={disabled ? 'font-semibold text-text-disabled' : 'font-semibold text-primary-dark'}>{label}</Text>
    </Pressable>
  );
}
