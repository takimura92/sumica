import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useRef, useState, type ComponentRef } from 'react';
import { Platform, Pressable, Text, View } from 'react-native';
import { GestureHandlerRootView, useNativeGesture, type NativeGesture } from 'react-native-gesture-handler';

import { PrimaryButton } from '../../../components/PrimaryButton';
import { ScreenLayout } from '../../../components/ScreenLayout';
import { ScreenLink } from '../../../components/ScreenLink';
import { RoomLoading2D } from '../components/RoomLoading2D';
import { FurnitureColorPicker, FurniturePreview } from '../layout/FurnitureColorPicker';
import { FurniturePicker } from '../layout/FurniturePicker';
import { furnitureCatalog, placeFurniture, type CatalogId, type FurniturePlacement } from '../layout/furniture-catalog';
import { inAdditionOrder } from '../layout/furniture-order';
import { adjacentLayerIndex, fitRoom, furnitureFitsOutline, getRoomBounds, keepInsideRoom, moveFurnitureLayer, toRoomPoint } from '../layout/layout-geometry';
import LayoutPreview from '../layout/LayoutPreview';
import { roomContainsPoint, type RoomOpening, type RoomPoint } from '../layout/room-outline';
import { listActiveFurnitureCatalogIds, loadRoom, saveFurnitureLayout, type RoomLayout } from '../room-data';

const sampleRoom = {
  shape_vertices: [{ x: 0, y: 0 }, { x: 420, y: 0 }, { x: 420, y: 460 }, { x: 0, y: 460 }],
};
const minimumScale = 0.5;
const maximumScale = 2;

function EditorButton({ label, onPress, disabled = false, danger = false }: {
  label: string;
  onPress: () => void;
  disabled?: boolean;
  danger?: boolean;
}) {
  const color = disabled ? 'bg-button-disabled' : danger ? 'bg-danger-light' : 'bg-primary-light';

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      className={`min-h-12 justify-center rounded-xl px-3.5 py-2 ${color}`}
    >
      <Text className={`text-sm font-semibold ${disabled ? 'text-text-disabled' : danger ? 'text-text-primary' : 'text-primary-dark'}`}>{label}</Text>
    </Pressable>
  );
}

export function FurnitureLayoutScreen() {
  const { roomId } = useLocalSearchParams<{ roomId: string }>();
  return (
    <GestureHandlerRootView>
      {roomId === 'demo'
        ? <FurnitureLayoutEditor roomId={roomId} vertices={sampleRoom.shape_vertices} />
        : <SavedRoomFurniture key={roomId} roomId={roomId} />}
    </GestureHandlerRootView>
  );
}

function SavedRoomFurniture({ roomId }: { roomId: string }) {
  const [room, setRoom] = useState<RoomLayout | 'failed' | null>(null);
  useEffect(() => {
    let active = true;
    void loadRoom(roomId).then(result => { if (active) setRoom(result); }, () => { if (active) setRoom('failed'); });
    return () => { active = false; };
  }, [roomId]);
  if (room && room !== 'failed' && room.shape_vertices) {
    return <FurnitureLayoutEditor roomId={roomId} vertices={room.shape_vertices} openings={room.room_structures} room={room} />;
  }
  return (
    <ScreenLayout title="家具配置・編集" align="top">
      {room === null ? <RoomLoading2D /> : (
        <Text accessibilityRole="alert" className="text-text-primary">間取りを表示できませんでした。</Text>
      )}
      <ScreenLink href={{ pathname: '/rooms/[roomId]', params: { roomId } }} label="部屋詳細へ戻る" dismissTo />
    </ScreenLayout>
  );
}

export function FurnitureLayoutEditor({ roomId, vertices, openings, room, initialFurniture, initialAdditionIds, floorMaterial, onSaveDraft, onCancelDraft, parentScrollGesture, embedded = false }: {
  roomId: string;
  vertices: RoomPoint[];
  openings?: RoomOpening[];
  room?: RoomLayout;
  initialFurniture?: FurniturePlacement[];
  initialAdditionIds?: string[];
  floorMaterial?: string | null;
  onSaveDraft?: (furniture: FurniturePlacement[], additionIds: string[]) => void;
  onCancelDraft?: () => void;
  parentScrollGesture?: NativeGesture;
  embedded?: boolean;
}) {
  const bounds = getRoomBounds(vertices);
  const [layout, setLayout] = useState(() => ({ appliedMove: 0, feedback: '', furniture: initialFurniture ?? (roomId === 'demo' ? [
    placeFurniture('bed-0', 'bed', 78, 125),
    placeFurniture('desk-0', 'desk', 308, 68),
    placeFurniture('sofa-0', 'sofa', 254, 312),
  ] : room?.furniturePlacements ?? []) }));
  const { furniture, appliedMove, feedback } = layout;
  const [additionIds, setAdditionIds] = useState(() =>
    initialAdditionIds ?? (room?.existingFurniture ?? furniture).map(item => item.id),
  );
  const nativeScrollGesture = useNativeGesture({});
  const scrollGesture = Platform.OS === 'web' ? undefined : parentScrollGesture ?? nativeScrollGesture;
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [showColors, setShowColors] = useState(false);
  const [showFurniturePicker, setShowFurniturePicker] = useState(false);
  const loadingCatalog = useRef(false);
  const [isCatalogLoading, setIsCatalogLoading] = useState(false);
  const [availableIds, setAvailableIds] = useState<CatalogId[]>();
  const roomView = useRef<ComponentRef<typeof View>>(null);
  const nextId = useRef(0);
  const saving = useRef(false);
  const [isSaving, setIsSaving] = useState(false);
  const [saveError, setSaveError] = useState('');
  const selected = furniture.find(item => item.id === selectedId);
  const scale = selected ? selected.width / furnitureCatalog[selected.catalog_id].width : 1;

  const moveFurniture = useCallback((id: string, x: number, y: number, sequence: number) => {
    if (saving.current) return;
    setLayout(current => ({
      ...current,
      appliedMove: sequence,
      furniture: current.furniture.map(item => item.id === id ? { ...item, x, y } : item),
    }));
  }, []);

  function setFurniture(update: (items: FurniturePlacement[]) => FurniturePlacement[]) {
    if (saving.current) return;
    setLayout(current => ({ ...current, furniture: update(current.furniture) }));
  }

  function setFeedback(message: string) {
    setLayout(current => ({ ...current, feedback: message }));
  }

  function changeSelected(update: (item: FurniturePlacement) => FurniturePlacement) {
    if (saving.current || !selectedId) return;
    setLayout(current => {
      const item = current.furniture.find(item => item.id === selectedId);
      if (!item) return current;
      const updated = keepInsideRoom(update(item), bounds);
      if (!furnitureFitsOutline(updated, vertices)) {
        return { ...current, feedback: 'この位置では家具が壁に収まりません。位置を変えてからお試しください。' };
      }
      return {
        ...current,
        feedback: '',
        furniture: current.furniture.map(item => item.id === selectedId ? updated : item),
      };
    });
  }

  function resizeSelected(step: number) {
    changeSelected(item => {
      const defaults = furnitureCatalog[item.catalog_id];
      const scale = Math.min(maximumScale, Math.max(minimumScale,
        Math.round((item.width / defaults.width + step) * 10) / 10,
      ));
      return { ...item, width: defaults.width * scale, depth: defaults.depth * scale };
    });
  }

  function addFurniture(catalogId: CatalogId, x?: number, y?: number) {
    if (saving.current) return;
    let id: string;
    do { id = `${catalogId}-${++nextId.current}`; } while (additionIds.includes(id));
    const initial = placeFurniture(id, catalogId, x ?? bounds.x + bounds.width / 2, y ?? bounds.y + bounds.depth / 2);
    const placement = findFurniturePlacement(initial, vertices, bounds, x === undefined);
    if (!placement) {
      setFeedback('家具を置ける位置が見つかりませんでした。');
      return;
    }
    setFeedback('');
    setFurniture(items => [...items, placement]);
    setAdditionIds(ids => [...ids, id]);
    setShowFurniturePicker(false);
    setSelectedId(id);
  }

  async function toggleFurniturePicker() {
    if (loadingCatalog.current || saving.current) return;
    if (showFurniturePicker) {
      setShowFurniturePicker(false);
      return;
    }
    setFeedback('');
    if (room || onSaveDraft) {
      loadingCatalog.current = true;
      setIsCatalogLoading(true);
      try {
        const ids = await listActiveFurnitureCatalogIds();
        setAvailableIds(ids);
        if (!ids.length) {
          setFeedback('現在追加できる家具がありません。');
          return;
        }
      } catch {
        setFeedback('家具一覧を取得できませんでした。もう一度お試しください。');
        return;
      } finally {
        loadingCatalog.current = false;
        setIsCatalogLoading(false);
      }
    }
    setShowFurniturePicker(true);
  }

  async function savePlacement() {
    if ((!room && !onSaveDraft) || saving.current || loadingCatalog.current) return;
    const outside = furniture.find(item => !furnitureFitsOutline(item, vertices));
    if (outside) {
      setSelectedId(outside.id);
      setSaveError(`「${outside.name}」が間取りに収まりません。移動または縮小してから保存してください。`);
      return;
    }
    saving.current = true;
    setIsSaving(true);
    setSaveError('');
    try {
      const savedIds = new Set(room?.furniturePlacements.map(item => item.id) ?? []);
      if (furniture.some(item => !savedIds.has(item.id))) {
        const ids = await listActiveFurnitureCatalogIds();
        setAvailableIds(ids);
        const unavailable = furniture.find(item => !savedIds.has(item.id) && !ids.includes(item.catalog_id));
        if (unavailable) {
          setSelectedId(unavailable.id);
          setSaveError(`「${unavailable.name}」は現在追加できません。この家具を削除してから保存してください。`);
          return;
        }
      }
      if (onSaveDraft) {
        onSaveDraft(furniture, additionIds);
      } else if (room) {
        await saveFurnitureLayout(room, furniture, additionIds);
        router.dismissTo('/');
      }
    } catch (error) {
      setSaveError(typeof error === 'object' && error && 'code' in error && error.code === '40001'
        ? '部屋または家具の配置が更新されています。画面を開き直してください。'
        : '家具の配置を保存できませんでした。もう一度お試しください。');
    } finally {
      saving.current = false;
      setIsSaving(false);
    }
  }

  function dropFurniture(catalogId: CatalogId, windowX: number, windowY: number) {
    roomView.current?.measureInWindow((left, top, width, height) => {
      const viewport = fitRoom(bounds, width, height);
      if (viewport.scale <= 0) return;
      const point = toRoomPoint(windowX - left, windowY - top, viewport);
      if (!roomContainsPoint(vertices, point)) return;
      addFurniture(catalogId, point.x, point.y);
    });
  }

  const editorContent = <>
      <View ref={roomView} collapsable={false} className="aspect-square w-full" pointerEvents={isSaving ? 'none' : 'auto'}>
        <LayoutPreview
          floorMaterial={room?.floor_material ?? floorMaterial}
          vertices={vertices}
          openings={openings}
          furniture={furniture}
          appliedMove={appliedMove}
          scrollGesture={scrollGesture}
          selectedId={selectedId}
          onSelect={setSelectedId}
          onMove={moveFurniture}
        />
      </View>
      {!!feedback && <Text accessibilityRole="alert" className="text-text-primary">{feedback}</Text>}
      <View className="z-10 items-start gap-2" pointerEvents={isSaving ? 'none' : 'auto'}>
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ expanded: showFurniturePicker, busy: isCatalogLoading, disabled: isCatalogLoading }}
          disabled={isCatalogLoading}
          onPress={() => void toggleFurniturePicker()}
          className="min-h-12 flex-row items-center gap-2 rounded-xl border border-border bg-surface px-4 py-2 active:bg-primary-light"
        >
          <Text accessible={false} className="text-lg font-semibold text-primary-dark">
            {showFurniturePicker ? '−' : '+'}
          </Text>
          <Text className="font-semibold text-primary-dark">
            {isCatalogLoading ? '家具一覧を読み込み中…' : showFurniturePicker ? '家具一覧を閉じる' : '家具を追加'}
          </Text>
        </Pressable>
        {showFurniturePicker && <FurniturePicker availableIds={availableIds} onAdd={addFurniture} onDrop={dropFurniture} scrollGesture={scrollGesture} />}
      </View>
      <View className="gap-4 rounded-2xl border border-border bg-surface p-4" pointerEvents={isSaving ? 'none' : 'auto'}>
        <View className="flex-row flex-wrap items-center justify-between gap-2">
          <Text accessibilityRole="header" className="text-base font-semibold text-text-primary">
            {selected ? `${selected.name}を編集` : '家具を選択'}
          </Text>
          {selected && (
            <Text className="rounded-full bg-background px-3 py-1 text-sm font-medium text-text-primary">
              {Math.round(scale * 100)}% ・ {selected.rotation}°
            </Text>
          )}
        </View>
        <View className="flex-row flex-wrap gap-2">
          {inAdditionOrder(furniture, additionIds).map((item, index) => (
            <Pressable
              key={item.id}
              accessibilityRole="button"
              accessibilityLabel={`${item.name}、一覧の${index + 1}番目`}
              accessibilityState={{ selected: item.id === selectedId }}
              className={item.id === selectedId
                ? 'size-16 items-center justify-center rounded-xl border-2 border-primary-dark bg-primary-light p-2'
                : 'size-16 items-center justify-center rounded-xl border border-border bg-background p-2'}
              onPress={() => setSelectedId(item.id)}
            >
              <FurniturePreview item={item} />
            </Pressable>
          ))}
        </View>
        {selected && (
          <FurnitureColorPicker
            value={selected.color}
            expanded={showColors}
            onToggle={() => setShowColors(open => !open)}
            onChange={color => changeSelected(item => ({ ...item, color }))}
          />
        )}
        {selected && furniture.length > 1 && (
          <View className="flex-row flex-wrap items-center gap-2">
            <Text className="text-sm font-semibold text-text-primary">重なり順</Text>
            <EditorButton
              label="上へ"
              disabled={adjacentLayerIndex(furniture, selected.id, 'up') < 0}
              onPress={() => setFurniture(items => moveFurnitureLayer(items, selected.id, 'up'))}
            />
            <EditorButton
              label="下へ"
              disabled={adjacentLayerIndex(furniture, selected.id, 'down') < 0}
              onPress={() => setFurniture(items => moveFurnitureLayer(items, selected.id, 'down'))}
            />
          </View>
        )}
        {selected && (
            <View className="flex-row flex-wrap gap-2 border-t border-border pt-3">
              <EditorButton label="45°回転" onPress={() => changeSelected(item => ({
                ...item, rotation: (item.rotation + 45) % 360,
              }))} />
              <EditorButton label="縮小" onPress={() => resizeSelected(-0.1)} disabled={scale <= minimumScale} />
              <EditorButton label="拡大" onPress={() => resizeSelected(0.1)} disabled={scale >= maximumScale} />
              <EditorButton label="削除" danger onPress={() => {
                setFurniture(items => items.filter(item => item.id !== selected.id));
                setSelectedId(null);
              }} />
            </View>
        )}
      </View>
      {!!saveError && <Text accessibilityRole="alert" className="rounded-xl bg-danger-light p-3 text-text-primary">{saveError}</Text>}
      {(room || onSaveDraft) && <PrimaryButton label={onSaveDraft ? '配置を反映' : '配置を保存'} busy={isSaving} disabled={isCatalogLoading} onPress={() => void savePlacement()} />}
      {onCancelDraft ? <EditorButton label="編集をやめる" disabled={isSaving} onPress={() => { if (!saving.current) onCancelDraft(); }} /> : <ScreenLink
        href={roomId === 'demo' ? '/' : { pathname: '/rooms/[roomId]', params: { roomId } }}
        label={roomId === 'demo' ? 'ホームへ戻る' : '部屋詳細へ戻る'}
        dismissTo
        disabled={isSaving}
      />}
    </>;

  const editor = embedded
    ? <View className="gap-5">{editorContent}</View>
    : <ScreenLayout title="家具配置・編集" align="top" scrollGesture={scrollGesture}>{editorContent}</ScreenLayout>;

  const dismissColors = showColors ? () => setShowColors(false) : undefined;
  return (
    <View
      className={embedded ? 'w-full' : 'flex-1'}
      onTouchEnd={Platform.OS !== 'web' ? dismissColors : undefined}
      onPointerUp={Platform.OS === 'web' ? dismissColors : undefined}
    >
      {editor}
    </View>
  );
}

function findFurniturePlacement(
  initial: FurniturePlacement,
  vertices: RoomPoint[],
  bounds: ReturnType<typeof getRoomBounds>,
  searchRoom: boolean,
) {
  for (let tenths = 10; tenths >= minimumScale * 10; tenths--) {
    const scale = tenths / 10;
    const item = keepInsideRoom({ ...initial, width: initial.width * scale, depth: initial.depth * scale }, bounds);
    if (furnitureFitsOutline(item, vertices)) return item;
    if (!searchRoom) continue;

    const xs = new Set(vertices.flatMap(point => [point.x - item.width / 2, point.x + item.width / 2]));
    const ys = new Set(vertices.flatMap(point => [point.y - item.depth / 2, point.y + item.depth / 2]));
    for (const x of xs) {
      for (const y of ys) {
        const candidate = { ...item, x, y };
        if (furnitureFitsOutline(candidate, vertices)) return candidate;
      }
    }
  }
}
