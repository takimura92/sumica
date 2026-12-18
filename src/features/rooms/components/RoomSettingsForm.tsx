import { router } from 'expo-router';
import { useRef, useState } from 'react';
import { Pressable, Text, TextInput, View } from 'react-native';

import { PrimaryButton } from '../../../components/PrimaryButton';
import { defaultFloorMaterial, floorOptions } from '../layout/flooring';
import { furnitureFitsOutline } from '../layout/layout-geometry';
import { RoomOutlinePreview } from '../layout/RoomOutlinePreview';
import { RoomOutlineEditor } from '../layout/RoomOutlineEditor';
import { DEFAULT_ROOM_OUTLINE } from '../layout/room-shape-presets';
import { RoomSettingDropdown } from './RoomSettingDropdown';
import {
  doorSwingFits, locateOpening, MIN_OPENING_WIDTH, openingOnWall, roomWalls,
  type RoomOpening, type RoomPoint,
} from '../layout/room-outline';
import { saveRoom, type RoomLayout } from '../room-data';
import { isLayoutlessRoomType } from '../room-types';

const INPUT_CLASS = 'min-h-12 rounded-xl border border-border bg-surface px-3 text-base text-text-primary';
const OPENING_NAMES = { window: '窓', door: 'ドア' };
const ROOM_TYPES = ['自室', 'リビング', '寝室', '子ども部屋', 'キッチン', '洗面所', '浴室', 'トイレ', 'その他'].map(value => ({ value, label: value }));

function Choice({ label, selected = false, danger = false, onPress }: { label: string; selected?: boolean; danger?: boolean; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" accessibilityState={{ selected }} onPress={onPress}
      className={`min-h-11 justify-center rounded-xl px-3 ${danger ? 'border border-danger bg-transparent active:bg-danger-light' : selected ? 'bg-primary-light' : 'border border-border bg-surface'}`}>
      <Text className={danger ? 'font-semibold text-danger' : 'font-semibold text-primary-dark'}>{label}</Text>
    </Pressable>
  );
}

export function RoomSettingsForm({ room, onSaved, onSavingChange }: {
  room?: RoomLayout;
  onSaved?: () => void;
  onSavingChange?: (saving: boolean) => void;
}) {
  const [roomType, setRoomType] = useState(room?.room_type ?? '');
  const [floorMaterial, setFloorMaterial] = useState(room ? room.floor_material ?? '' : defaultFloorMaterial);
  const [openDropdown, setOpenDropdown] = useState<'type' | 'floor' | null>(null);
  const [vertices, setVertices] = useState<RoomPoint[] | null>(room ? room.shape_vertices : DEFAULT_ROOM_OUTLINE);
  const [editingOutline, setEditingOutline] = useState(false);
  const [openings, setOpenings] = useState(room?.room_structures ?? []);
  const [wallIndex, setWallIndex] = useState(0);
  const [openingIndex, setOpeningIndex] = useState<number | null>(null);
  const [placement, setPlacement] = useState<{ kind: RoomOpening['structure_type']; index?: number } | null>(null);
  const [width, setWidth] = useState('80');
  const [feedback, setFeedback] = useState('');
  const [saving, setSaving] = useState(false);
  const busy = useRef(false);
  const preserveExistingLayout = room?.room_type === roomType && room.shape_vertices !== null;
  const withoutLayout = isLayoutlessRoomType(roomType) && !preserveExistingLayout;
  const walls = roomWalls(vertices ?? []);
  const cannotSave = saving || editingOutline || !!placement || openingIndex !== null || !roomType.trim();
  const editingOpening = openingIndex === null ? undefined : openings[openingIndex];

  function toggleDropdown(dropdown: 'type' | 'floor') {
    setOpenDropdown(current => current === dropdown ? null : dropdown);
  }

  function selectRoomType(value: string) {
    setOpenDropdown(null);
    if (isLayoutlessRoomType(value) && value !== room?.room_type && (room?.existingFurniture.length || room?.room_structures.length)) {
      setFeedback('間取りなしに変更する前に、配置済みの家具・窓・ドアを確認してください。');
      return;
    }
    setRoomType(value);
    setEditingOutline(false);
    setPlacement(null);
    setOpeningIndex(null);
    setFeedback('');
  }

  function beginPlacement(kind: RoomOpening['structure_type'], index?: number) {
    setPlacement({ kind, index });
    setOpeningIndex(null);
    setFeedback('');
  }

  function editOpening(index: number) {
    setOpeningIndex(index);
    setWallIndex(locateOpening(walls, openings[index]));
    setWidth(String(openings[index].width));
    setPlacement(null);
    setFeedback('');
  }

  function storeOpening(opening: RoomOpening, index: number | undefined, wallIndex: number) {
    if (opening.width < MIN_OPENING_WIDTH) {
      setFeedback(`${OPENING_NAMES[opening.structure_type]}の幅は${MIN_OPENING_WIDTH}以上にしてください。`);
      return;
    }
    if (opening.structure_type === 'door' && !doorSwingFits(walls, wallIndex, opening)) {
      setFeedback('ドアの開閉範囲が部屋に収まりません。幅を狭めるか、位置を変えてください。');
      return;
    }
    const overlaps = openings.some((item, itemIndex) => itemIndex !== index && locateOpening(walls, item) === wallIndex &&
      Math.hypot(item.x - opening.x, item.y - opening.y) < (item.width + opening.width) / 2 - 0.001);
    if (overlaps) {
      setFeedback('窓やドアが重なります。別の位置を選んでください。');
      return;
    }
    setOpenings(items => index === undefined ? [...items, opening]
      : items.map((item, itemIndex) => itemIndex === index ? { ...opening, id: item.id } : item));
    setPlacement(null);
    setOpeningIndex(null);
    setWallIndex(wallIndex);
    setFeedback('');
  }

  function dropOpening(index: number, point: RoomPoint, tolerance: number) {
    const opening = openings[index];
    let nearest: { wallIndex: number; position: number; distance: number } | undefined;
    for (const [wallIndex, { start, end, length }] of walls.entries()) {
      if (length < opening.width) continue;
      const dx = end.x - start.x;
      const dy = end.y - start.y;
      const ratio = Math.max(0, Math.min(1, ((point.x - start.x) * dx + (point.y - start.y) * dy) / length ** 2));
      const distance = Math.hypot(point.x - (start.x + ratio * dx), point.y - (start.y + ratio * dy));
      if (distance <= tolerance && (!nearest || distance < nearest.distance)) nearest = { wallIndex, position: ratio * 100, distance };
    }
    if (!nearest) {
      setFeedback('窓・ドアは壁の近くで離してください。');
      return;
    }
    storeOpening(openingOnWall(walls[nearest.wallIndex], opening.structure_type, opening.width, nearest.position), index, nearest.wallIndex);
  }

  function placeOnWall(wallIndex: number, position: number) {
    if (!placement) return;
    const wall = walls[wallIndex];
    const previousWidth = placement.index === undefined ? undefined : openings[placement.index]?.width;
    const defaultWidth = placement.kind === 'door' ? 80 : 100;
    let openingWidth = previousWidth ?? Math.min(defaultWidth, wall.length);
    if (wall.length < MIN_OPENING_WIDTH || openingWidth > wall.length) {
      setFeedback('この壁は窓やドアの幅より短いです。別の壁を選んでください。');
      return;
    }
    if (previousWidth === undefined && placement.kind === 'door') {
      while (openingWidth > MIN_OPENING_WIDTH && !doorSwingFits(walls, wallIndex, openingOnWall(wall, 'door', openingWidth, position))) {
        openingWidth = Math.max(MIN_OPENING_WIDTH, openingWidth - 10);
      }
    }
    storeOpening(openingOnWall(wall, placement.kind, openingWidth, position), placement.index, wallIndex);
  }

  function resizeOpening() {
    if (!editingOpening || openingIndex === null) return;
    const wallIndex = locateOpening(walls, editingOpening);
    const wall = walls[wallIndex];
    const openingWidth = Number(width);
    if (!wall) {
      setFeedback('幅を調整する前に、壁に配置し直してください。');
      return;
    }
    if (!width.trim() || !Number.isFinite(openingWidth) || openingWidth > wall.length) {
      setFeedback('壁の長さ以内で幅を入力してください。');
      return;
    }
    const position = Math.hypot(editingOpening.x - wall.start.x, editingOpening.y - wall.start.y) / wall.length * 100;
    storeOpening(openingOnWall(wall, editingOpening.structure_type, openingWidth, position), openingIndex, wallIndex);
  }

  async function save() {
    if (cannotSave || busy.current) return;
    const savedVertices = withoutLayout ? null : vertices;
    const savedOpenings = withoutLayout ? [] : openings;
    if (savedOpenings.some(opening => locateOpening(walls, opening) < 0)) {
      setFeedback('壁から外れた窓・ドアを配置し直してから保存してください。');
      return;
    }
    if (savedOpenings.some(opening => opening.structure_type === 'door' && !doorSwingFits(walls, locateOpening(walls, opening), opening))) {
      setFeedback('開閉範囲が収まらないドアがあります。幅か位置を調整してから保存してください。');
      return;
    }
    const outside = savedVertices && room?.existingFurniture.find(item => !furnitureFitsOutline(item, savedVertices));
    if (outside) {
      setFeedback(`「${outside.name}」が新しい間取りに収まりません。「家具配置・編集」で移動または縮小してから、間取りを編集し直してください。`);
      return;
    }
    busy.current = true;
    setSaving(true);
    onSavingChange?.(true);
    setFeedback('');
    try {
      const id = await saveRoom(room, roomType, savedVertices, savedOpenings, floorMaterial || null);
      const furnitureRoute = { pathname: '/rooms/[roomId]/furniture' as const, params: { roomId: id } };
      if (savedVertices && !room?.isFurnitureConfigured) {
        if (onSaved) {
          onSaved();
          router.push(furnitureRoute);
        } else {
          router.replace(furnitureRoute);
        }
      } else {
        router.dismissTo('/');
      }
    } catch (error) {
      setFeedback(typeof error === 'object' && error && 'code' in error && error.code === '40001'
        ? '部屋が別の操作で更新されました。画面を開き直してから編集してください。'
        : '部屋を保存できませんでした。接続を確認して、もう一度お試しください。');
    } finally {
      busy.current = false;
      setSaving(false);
      onSavingChange?.(false);
    }
  }

  return (
    <View className="gap-5" pointerEvents={saving ? 'none' : 'auto'}>
      <RoomSettingDropdown label="部屋の種類" placeholder="種類を選ぶ" value={roomType} options={ROOM_TYPES}
        expanded={openDropdown === 'type'} onToggle={() => toggleDropdown('type')}
        onSelect={selectRoomType} />
      <RoomSettingDropdown label="床材" placeholder="床材を選ぶ" value={floorMaterial} options={floorOptions}
        expanded={openDropdown === 'floor'} onToggle={() => toggleDropdown('floor')}
        onSelect={value => { setFloorMaterial(value); setOpenDropdown(null); }} />
      {withoutLayout ? (
        <Text className="text-base text-text-primary">この場所は間取りなしで登録し、掃除一覧で管理できます。</Text>
      ) : (
        <View className="gap-3" onStartShouldSetResponderCapture={() => { setOpenDropdown(null); return false; }}>
          <View className="flex-row flex-wrap items-center justify-between gap-2">
            <Text accessibilityRole="header" className="text-lg font-semibold text-text-primary">部屋の形</Text>
            {!editingOutline && <Choice label={vertices ? '形を編集' : '間取りを作る'} onPress={() => {
              setOpenDropdown(null);
              setPlacement(null);
              setOpeningIndex(null);
              setWallIndex(index => Math.max(0, index));
              setEditingOutline(true);
            }} />}
          </View>
          {editingOutline ? (
            <RoomOutlineEditor floorMaterial={floorMaterial}
              initialOutline={{ vertices: vertices ?? DEFAULT_ROOM_OUTLINE, openings, wall: wallIndex }}
              furniture={room?.furniturePlacements}
              existingFurniture={room?.existingFurniture}
              onApply={outline => {
                setVertices(outline.vertices);
                setOpenings(outline.openings);
                setWallIndex(outline.wall);
                setOpeningIndex(null);
                setPlacement(null);
                setEditingOutline(false);
                setFeedback('');
              }}
              onCancel={() => setEditingOutline(false)}
            />
          ) : (
            <>
              {vertices && (
                <>
                  <RoomOutlinePreview floorMaterial={floorMaterial} vertices={vertices} openings={openings} furniture={room?.furniturePlacements}
                    selectedWall={placement ? -1 : wallIndex}
                    onWallPress={placement ? placeOnWall : undefined} onOpeningPress={editOpening} onOpeningDrop={dropOpening} />
                  {!placement && openings.length > 0 && <Text className="text-sm text-text-secondary">窓・ドアは長押しして移動できます。</Text>}
                  <View className="flex-row flex-wrap gap-2">
                    <Choice label="窓を追加" selected={placement?.kind === 'window' && placement.index === undefined} onPress={() => beginPlacement('window')} />
                    <Choice label="ドアを追加" selected={placement?.kind === 'door' && placement.index === undefined} onPress={() => beginPlacement('door')} />
                    {placement && <Choice label="配置をやめる" onPress={() => { setPlacement(null); setFeedback(''); }} />}
                  </View>
                  {placement && <Text className="text-sm text-primary-dark">{OPENING_NAMES[placement.kind]}を置く位置を間取りの壁でタップしてください。</Text>}
                  {!!feedback && placement && <Text accessibilityRole="alert" className="text-text-primary">{feedback}</Text>}
                </>
              )}
              <View className="flex-row flex-wrap gap-2">
                {vertices && openings.length === 0 && !room?.existingFurniture.length && <Choice label="間取りなし" onPress={() => { setVertices(null); setWallIndex(0); setPlacement(null); }} />}
              </View>
            </>
          )}
        </View>
      )}
      {!withoutLayout && vertices && openings.length > 0 && !editingOutline && (
        <View className="gap-3 rounded-2xl border border-border bg-surface p-4">
          <Text accessibilityRole="header" className="text-lg font-semibold text-text-primary">窓・ドア</Text>
          {openings.map((opening, index) => {
            const placedWall = locateOpening(walls, opening);
            return (
              <View key={opening.id ?? index} className="flex-row flex-wrap items-center gap-2">
                <Text className="flex-1 text-text-primary">{OPENING_NAMES[opening.structure_type]} {index + 1}{placedWall < 0 ? '（要再配置）' : opening.structure_type === 'door' && !doorSwingFits(walls, placedWall, opening) ? '（開閉範囲を要調整）' : ''}</Text>
                <Choice label="詳細" selected={openingIndex === index} onPress={() => {
                  if (openingIndex === index) {
                    setOpeningIndex(null);
                    setFeedback('');
                  } else {
                    editOpening(index);
                  }
                }} />
                <Choice label="削除" danger onPress={() => { setOpenings(items => items.filter((_, i) => i !== index)); setOpeningIndex(null); setPlacement(null); setFeedback(''); }} />
              </View>
            );
          })}
          {editingOpening && openingIndex !== null && (
            <View className="gap-2 border-t border-border pt-3">
              <Text className="text-sm font-semibold text-text-primary">{OPENING_NAMES[editingOpening.structure_type]} {openingIndex + 1} の幅</Text>
              <Text className="text-sm text-text-secondary">最小幅 {MIN_OPENING_WIDTH}</Text>
              <TextInput accessibilityLabel="窓またはドアの幅" value={width} onChangeText={setWidth} keyboardType="decimal-pad"
                returnKeyType="done" onSubmitEditing={resizeOpening} className={INPUT_CLASS} />
              <View className="flex-row flex-wrap gap-2">
                <Choice label="幅を反映" onPress={resizeOpening} />
                {locateOpening(walls, editingOpening) < 0 && <Choice label={`${OPENING_NAMES[editingOpening.structure_type]} ${openingIndex + 1} を再配置`}
                  onPress={() => beginPlacement(editingOpening.structure_type, openingIndex)} />}
                <Choice label="閉じる" onPress={() => { setOpeningIndex(null); setFeedback(''); }} />
              </View>
            </View>
          )}
        </View>
      )}
      {!!feedback && !placement && <Text accessibilityRole="alert" className="rounded-xl bg-danger-light p-3 text-text-primary">{feedback}</Text>}
      <PrimaryButton label="部屋を保存" disabled={cannotSave} busy={saving} onPress={() => void save()} />
    </View>
  );
}
