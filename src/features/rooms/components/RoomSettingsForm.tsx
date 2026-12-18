import { router } from 'expo-router';
import * as Crypto from 'expo-crypto';
import { useRef, useState } from 'react';
import { Pressable, Text, TextInput, View } from 'react-native';
import type { NativeGesture } from 'react-native-gesture-handler';

import { PrimaryButton } from '../../../components/PrimaryButton';
import { defaultFloorMaterial, floorOptions } from '../layout/flooring';
import type { FurniturePlacement } from '../layout/furniture-catalog';
import { furnitureFitsOutline } from '../layout/layout-geometry';
import { RoomOutlinePreview } from '../layout/RoomOutlinePreview';
import { RoomOutlineEditor } from '../layout/RoomOutlineEditor';
import { DEFAULT_ROOM_OUTLINE } from '../layout/room-shape-presets';
import { RoomSettingDropdown } from './RoomSettingDropdown';
import {
  doorSwingFits, locateOpening, MIN_OPENING_WIDTH, openingOnWall, roomWalls,
  type RoomOpening, type RoomPoint,
} from '../layout/room-outline';
import { createTemplateRoom, listActiveFurnitureCatalogIds, saveRoom, type RoomLayout } from '../room-data';
import { templateFurniture as makeTemplateFurniture, templateOpenings, templateVertices, type RoomTemplate } from '../room-templates';
import { FurnitureLayoutEditor } from '../screens/FurnitureLayoutScreen';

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

export function RoomSettingsForm({ room, template, onSaved, onSavingChange, scrollGesture }: {
  room?: RoomLayout;
  template?: RoomTemplate;
  onSaved?: () => void;
  onSavingChange?: (saving: boolean) => void;
  scrollGesture?: NativeGesture;
}) {
  const [roomType, setRoomType] = useState(room?.room_type ?? template?.roomType ?? '');
  const [floorMaterial, setFloorMaterial] = useState(room ? room.floor_material ?? '' : template ? template.floorMaterial ?? '' : defaultFloorMaterial);
  const [openDropdown, setOpenDropdown] = useState<'type' | 'floor' | null>(null);
  const [vertices, setVertices] = useState<RoomPoint[] | null>(room ? room.shape_vertices : template ? templateVertices(template) : DEFAULT_ROOM_OUTLINE);
  const [editingOutline, setEditingOutline] = useState(false);
  const [openings, setOpenings] = useState(room?.room_structures ?? (template ? templateOpenings(template) : []));
  const [draftFurniture, setDraftFurniture] = useState<FurniturePlacement[]>(() => template ? makeTemplateFurniture(template) : []);
  const [draftAdditionIds, setDraftAdditionIds] = useState<string[]>(() => template ? makeTemplateFurniture(template).map(item => item.id) : []);
  const [editingTemplateFurniture, setEditingTemplateFurniture] = useState(false);
  const pendingRequestId = useRef<string | null>(null);
  const [retryPending, setRetryPending] = useState(false);
  const [wallIndex, setWallIndex] = useState(0);
  const [openingIndex, setOpeningIndex] = useState<number | null>(null);
  const [placement, setPlacement] = useState<{ kind: RoomOpening['structure_type']; index?: number } | null>(null);
  const [width, setWidth] = useState('80');
  const [feedback, setFeedback] = useState('');
  const [saving, setSaving] = useState(false);
  const busy = useRef(false);
  const completed = useRef(false);
  const [isCompleted, setIsCompleted] = useState(false);
  const walls = roomWalls(vertices ?? []);
  const cannotSave = saving || editingOutline || editingTemplateFurniture || !!placement || openingIndex !== null || !roomType.trim();
  const editingOpening = openingIndex === null ? undefined : openings[openingIndex];

  function toggleDropdown(dropdown: 'type' | 'floor') {
    setOpenDropdown(current => current === dropdown ? null : dropdown);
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
    if (cannotSave || busy.current || completed.current) return;
    if (openings.some(opening => locateOpening(walls, opening) < 0)) {
      setFeedback('壁から外れた窓・ドアを配置し直してから保存してください。');
      return;
    }
    if (openings.some(opening => opening.structure_type === 'door' && !doorSwingFits(walls, locateOpening(walls, opening), opening))) {
      setFeedback('開閉範囲が収まらないドアがあります。幅か位置を調整してから保存してください。');
      return;
    }
    const outside = vertices && (room?.existingFurniture ?? draftFurniture).find(item => !furnitureFitsOutline(item, vertices));
    if (outside) {
      setFeedback(`「${outside.name}」が新しい間取りに収まりません。「家具配置・編集」で移動または縮小してから、間取りを編集し直してください。`);
      return;
    }
    busy.current = true;
    setSaving(true);
    onSavingChange?.(true);
    setFeedback('');
    try {
      if (template && vertices && draftFurniture.length > 0 && !pendingRequestId.current) {
        const activeIds = await listActiveFurnitureCatalogIds();
        const unavailable = draftFurniture.find(item => !activeIds.includes(item.catalog_id));
        if (unavailable) {
          setFeedback(`「${unavailable.name}」は現在追加できません。家具一覧を確認してください。`);
          return;
        }
      }
      if (template) {
        pendingRequestId.current ??= Crypto.randomUUID();
        await createTemplateRoom(pendingRequestId.current, roomType, vertices, openings, floorMaterial || null, draftFurniture, draftAdditionIds);
        pendingRequestId.current = null;
        setRetryPending(false);
        completed.current = true;
        setIsCompleted(true);
        router.dismissTo('/');
        return;
      }
      const id = await saveRoom(room, roomType, vertices, openings, floorMaterial || null);
      const furnitureRoute = { pathname: '/rooms/[roomId]/furniture' as const, params: { roomId: id } };
      if (vertices && !room?.isFurnitureConfigured) {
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
      const code = typeof error === 'object' && error && 'code' in error && typeof error.code === 'string' ? error.code : '';
      if (template && pendingRequestId.current && (!code || code.startsWith('PGRST0'))) {
        setRetryPending(true);
        setFeedback('保存結果を確認できませんでした。内容を変更せず、もう一度「部屋を保存」を押してください。');
      } else {
        pendingRequestId.current = null;
        setRetryPending(false);
        setFeedback(code === '40001'
          ? '部屋が別の操作で更新されました。画面を開き直してから編集してください。'
          : '部屋を保存できませんでした。接続を確認して、もう一度お試しください。');
      }
    } finally {
      busy.current = false;
      setSaving(false);
      onSavingChange?.(false);
    }
  }

  if (editingTemplateFurniture && vertices && template) {
    return <View className="gap-4">
      <Text accessibilityRole="header" className="text-lg font-semibold text-text-primary">{template.name}の家具配置</Text>
      <FurnitureLayoutEditor key={template.id} roomId="template-draft" vertices={vertices} openings={openings}
        floorMaterial={floorMaterial} initialFurniture={draftFurniture} initialAdditionIds={draftAdditionIds} embedded
        parentScrollGesture={scrollGesture}
        onSaveDraft={(items, ids) => { setDraftFurniture(items); setDraftAdditionIds(ids); setEditingTemplateFurniture(false); setFeedback(''); }}
        onCancelDraft={() => setEditingTemplateFurniture(false)} />
    </View>;
  }

  return (
    <View className="gap-5" pointerEvents={saving ? 'none' : 'auto'}>
      <View className="gap-5" pointerEvents={retryPending ? 'none' : 'auto'}>
      <RoomSettingDropdown label="部屋の種類" placeholder="種類を選ぶ" value={roomType} options={ROOM_TYPES}
        expanded={openDropdown === 'type'} onToggle={() => toggleDropdown('type')}
        onSelect={value => { setRoomType(value); setOpenDropdown(null); }} />
      <RoomSettingDropdown label="床材" placeholder="床材を選ぶ" value={floorMaterial} options={floorOptions}
        expanded={openDropdown === 'floor'} onToggle={() => toggleDropdown('floor')}
        onSelect={value => { setFloorMaterial(value); setOpenDropdown(null); }} />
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
            furniture={room?.furniturePlacements ?? draftFurniture}
            existingFurniture={room?.existingFurniture ?? draftFurniture}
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
                <RoomOutlinePreview floorMaterial={floorMaterial} vertices={vertices} openings={openings} furniture={room?.furniturePlacements ?? draftFurniture}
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
              {vertices && openings.length === 0 && draftFurniture.length === 0 && <Choice label="間取りなし" onPress={() => { setVertices(null); setWallIndex(0); setPlacement(null); }} />}
            </View>
          </>
        )}
      </View>
      {vertices && openings.length > 0 && !editingOutline && (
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
      {template && vertices && !editingOutline && <View className="gap-3 rounded-2xl border border-border bg-surface p-4">
        <Text accessibilityRole="header" className="text-lg font-semibold text-text-primary">テンプレートの家具</Text>
        <Text className="text-sm text-text-secondary">{draftFurniture.length}点を配置。登録前に移動・回転・追加・削除できます。</Text>
        <Choice label="家具配置を編集" onPress={() => { setOpenDropdown(null); setEditingTemplateFurniture(true); }} />
      </View>}
      </View>
      {!!feedback && !placement && <Text accessibilityRole="alert" className="rounded-xl bg-danger-light p-3 text-text-primary">{feedback}</Text>}
      <PrimaryButton label="部屋を保存" disabled={cannotSave || isCompleted} busy={saving} onPress={() => void save()} />
    </View>
  );
}
