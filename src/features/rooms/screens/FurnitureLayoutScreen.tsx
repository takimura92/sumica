import { useLocalSearchParams } from 'expo-router';
import { useCallback, useRef, useState, type ComponentRef } from 'react';
import { Platform, Pressable, Text, View } from 'react-native';
import { GestureHandlerRootView, useNativeGesture } from 'react-native-gesture-handler';

import { ScreenLayout } from '../../../components/ScreenLayout';
import { ScreenLink } from '../../../components/ScreenLink';
import { FurnitureColorPicker, FurniturePreview } from '../layout/FurnitureColorPicker';
import { FurniturePicker } from '../layout/FurniturePicker';
import { furnitureCatalog, placeFurniture, type CatalogId, type FurniturePlacement } from '../layout/furniture-catalog';
import { fitRoom, getRoomBounds, keepInsideRoom, toRoomPoint } from '../layout/layout-geometry';
import LayoutPreview from '../layout/LayoutPreview';

const sampleRoom = {
  shape_vertices: [{ x: 0, y: 0 }, { x: 420, y: 0 }, { x: 420, y: 460 }, { x: 0, y: 460 }],
};
const bounds = getRoomBounds(sampleRoom.shape_vertices);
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
  return (
    <GestureHandlerRootView>
      <FurnitureLayoutEditor />
    </GestureHandlerRootView>
  );
}

function FurnitureLayoutEditor() {
  const { roomId } = useLocalSearchParams<{ roomId: string }>();
  const [layout, setLayout] = useState(() => ({ appliedMove: 0, furniture: [
    placeFurniture('bed-0', 'bed', 78, 125),
    placeFurniture('desk-0', 'desk', 308, 68),
    placeFurniture('sofa-0', 'sofa', 254, 312),
  ] }));
  const { furniture, appliedMove } = layout;
  const nativeScrollGesture = useNativeGesture({});
  const scrollGesture = Platform.OS === 'web' ? undefined : nativeScrollGesture;
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [showFurniturePicker, setShowFurniturePicker] = useState(false);
  const roomView = useRef<ComponentRef<typeof View>>(null);
  const nextId = useRef(0);
  const selected = furniture.find(item => item.id === selectedId);
  const scale = selected ? selected.width / furnitureCatalog[selected.catalog_id].width : 1;

  const moveFurniture = useCallback((id: string, x: number, y: number, sequence: number) => {
    setLayout(current => ({
      appliedMove: sequence,
      furniture: current.furniture.map(item => item.id === id ? { ...item, x, y } : item),
    }));
  }, []);

  function setFurniture(update: (items: FurniturePlacement[]) => FurniturePlacement[]) {
    setLayout(current => ({ ...current, furniture: update(current.furniture) }));
  }

  function changeSelected(update: (item: FurniturePlacement) => FurniturePlacement) {
    setFurniture(items => items.map(item => item.id === selectedId ? keepInsideRoom(update(item), bounds) : item));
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

  function addFurniture(catalogId: CatalogId, x = bounds.width / 2, y = bounds.depth / 2) {
    const id = `${catalogId}-${++nextId.current}`;
    const item = keepInsideRoom(placeFurniture(id, catalogId, x, y), bounds);
    const isRug = catalogId === 'roundRug' || catalogId === 'rugBeige';
    setFurniture(items => isRug ? [item, ...items] : [...items, item]);
    setShowFurniturePicker(false);
    setSelectedId(id);
  }

  function dropFurniture(catalogId: CatalogId, windowX: number, windowY: number) {
    roomView.current?.measureInWindow((left, top, width, height) => {
      const viewport = fitRoom(bounds, width, height);
      if (viewport.scale <= 0) return;
      const point = toRoomPoint(windowX - left, windowY - top, viewport);
      if (point.x < bounds.x || point.x > bounds.x + bounds.width ||
          point.y < bounds.y || point.y > bounds.y + bounds.depth) return;
      addFurniture(catalogId, point.x, point.y);
    });
  }

  return (
    <ScreenLayout title="家具配置・編集" align="top" scrollGesture={scrollGesture}>
      <View ref={roomView} collapsable={false} className="aspect-square w-full">
        <LayoutPreview
          vertices={sampleRoom.shape_vertices}
          furniture={furniture}
          appliedMove={appliedMove}
          scrollGesture={scrollGesture}
          selectedId={selectedId}
          onSelect={setSelectedId}
          onMove={moveFurniture}
        />
      </View>
      <View className="z-10 items-start gap-2">
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ expanded: showFurniturePicker }}
          onPress={() => setShowFurniturePicker(open => !open)}
          className="min-h-12 flex-row items-center gap-2 rounded-xl border border-border bg-surface px-4 py-2 active:bg-primary-light"
        >
          <Text accessible={false} className="text-lg font-semibold text-primary-dark">
            {showFurniturePicker ? '−' : '+'}
          </Text>
          <Text className="font-semibold text-primary-dark">
            {showFurniturePicker ? '家具一覧を閉じる' : '家具を追加'}
          </Text>
        </Pressable>
        {showFurniturePicker && <FurniturePicker onAdd={addFurniture} onDrop={dropFurniture} scrollGesture={scrollGesture} />}
      </View>
      <View className="gap-4 rounded-2xl border border-border bg-surface p-4">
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
          {furniture.map((item, index) => (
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
            onChange={color => changeSelected(item => ({ ...item, color }))}
          />
        )}
        {selected && (
            <View className="flex-row flex-wrap gap-2 border-t border-border pt-3">
              <EditorButton label="90°回転" onPress={() => changeSelected(item => ({
                ...item, rotation: (item.rotation + 90) % 360,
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
      <ScreenLink
        href={{ pathname: '/rooms/[roomId]', params: { roomId } }}
        label="部屋詳細へ戻る"
        dismissTo
      />
    </ScreenLayout>
  );
}
