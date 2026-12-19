import { router, useFocusEffect } from 'expo-router';
import * as Crypto from 'expo-crypto';
import { useCallback, useRef, useState } from 'react';
import { Pressable, Text, TextInput, View } from 'react-native';
import type { NativeGesture } from 'react-native-gesture-handler';

import { PrimaryButton } from '../../../components/PrimaryButton';
import { ScreenLink } from '../../../components/ScreenLink';
import { defaultFloorMaterial, floorOptions } from '../layout/flooring';
import type { FurniturePlacement } from '../layout/furniture-catalog';
import { furnitureFitsOutline } from '../layout/layout-geometry';
import { RoomOutlinePreview } from '../layout/RoomOutlinePreview';
import { RoomOutlineEditor } from '../layout/RoomOutlineEditor';
import { DEFAULT_ROOM_OUTLINE } from '../layout/room-shape-presets';
import { RoomSettingDropdown } from './RoomSettingDropdown';
import {
  doorSwingFits, locateOpening, MIN_OPENING_WIDTH, openingOnWall, roomWalls, sameRoomShape,
  type RoomOpening, type RoomPoint,
} from '../layout/room-outline';
import { createTemplateRoom, listActiveFurnitureCatalogIds, prepareTemplateRoomRequest, saveRoom, type RoomLayout } from '../room-data';
import { clearPendingTemplateRoom, storePendingTemplateRoom } from '../pending-template-room';
import { isUncertainRoomSaveError, type TemplateRoomRequest } from '../template-room-request';
import { isLayoutlessRoomType } from '../room-types';
import { templateFurniture as makeTemplateFurniture, templateOpenings, templateVertices, type RoomTemplate } from '../room-templates';
import { FurnitureLayoutEditor } from '../screens/FurnitureLayoutScreen';

const INPUT_CLASS = 'min-h-12 rounded-xl border border-border bg-surface px-3 text-base text-text-primary';
const OPENING_NAMES = { window: '窓', door: 'ドア' };
const ROOM_TYPES = ['自室', 'リビング', '寝室', '子ども部屋', 'キッチン', '洗面所', '浴室', 'トイレ', 'その他'].map(value => ({ value, label: value }));

function Choice({ label, selected = false, danger = false, disabled = false, onPress }: { label: string; selected?: boolean; danger?: boolean; disabled?: boolean; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" accessibilityState={{ selected, disabled }} disabled={disabled} onPress={onPress}
      className={`min-h-11 justify-center rounded-xl px-3 ${disabled ? 'bg-button-disabled' : danger ? 'border border-danger bg-transparent active:bg-danger-light' : selected ? 'bg-primary-light' : 'border border-border bg-surface'}`}>
      <Text className={disabled ? 'font-semibold text-text-disabled' : danger ? 'font-semibold text-danger' : 'font-semibold text-primary-dark'}>{label}</Text>
    </Pressable>
  );
}

export function RoomSettingsForm({ room, template, ownerId, initialPending, checkingPending = false, onPendingChange, onCreated, onSaved, onSavingChange, scrollGesture }: {
  room?: RoomLayout;
  template?: RoomTemplate;
  ownerId?: string;
  initialPending?: TemplateRoomRequest;
  checkingPending?: boolean;
  onPendingChange?: (pending: boolean) => void;
  onCreated?: () => void;
  onSaved?: () => void;
  onSavingChange?: (saving: boolean) => void;
  scrollGesture?: NativeGesture;
}) {
  const [roomType, setRoomType] = useState(initialPending?.roomType ?? room?.room_type ?? template?.roomType ?? '');
  const [floorMaterial, setFloorMaterial] = useState(initialPending ? initialPending.floorMaterial ?? '' : room ? room.floor_material ?? '' : template ? template.floorMaterial ?? '' : defaultFloorMaterial);
  const [openDropdown, setOpenDropdown] = useState<'type' | 'floor' | null>(null);
  const [vertices, setVertices] = useState<RoomPoint[] | null>(initialPending ? initialPending.vertices : room ? room.shape_vertices : template ? templateVertices(template) : DEFAULT_ROOM_OUTLINE);
  const [editingOutline, setEditingOutline] = useState(false);
  const [outlineDragging, setOutlineDragging] = useState(false);
  const [removedOpeningCount, setRemovedOpeningCount] = useState(0);
  const outlineSnapshot = useRef<{ vertices: RoomPoint[] | null; openings: RoomOpening[]; wall: number; removedOpeningCount: number } | null>(null);
  const [openings, setOpenings] = useState(initialPending?.openings ?? room?.room_structures ?? (template ? templateOpenings(template) : []));
  const [draftFurniture, setDraftFurniture] = useState<FurniturePlacement[]>(() => initialPending?.furniture ?? (template ? makeTemplateFurniture(template) : []));
  const [draftAdditionIds, setDraftAdditionIds] = useState<string[]>(() => initialPending?.additionIds ?? (template ? makeTemplateFurniture(template).map(item => item.id) : []));
  const [editingTemplateFurniture, setEditingTemplateFurniture] = useState(false);
  const pendingRequest = useRef<TemplateRoomRequest | null>(initialPending ?? null);
  const [pendingSnapshot, setPendingSnapshot] = useState(initialPending ?? null);
  const [retryPending, setRetryPending] = useState(!!initialPending);
  const [wallIndex, setWallIndex] = useState(0);
  const [openingIndex, setOpeningIndex] = useState<number | null>(null);
  const [placement, setPlacement] = useState<{ kind: RoomOpening['structure_type']; index?: number } | null>(null);
  const [width, setWidth] = useState('80');
  const [feedback, setFeedback] = useState(initialPending ? '前回の保存結果を確認します。同じ内容で再試行してください。' : '');
  const [saving, setSaving] = useState(false);
  const busy = useRef(false);
  const completed = useRef(false);
  const [isCompleted, setIsCompleted] = useState(false);
  const preserveExistingLayout = room?.room_type === roomType && room.shape_vertices !== null;
  const withoutLayout = isLayoutlessRoomType(roomType) && !preserveExistingLayout;
  const walls = roomWalls(vertices ?? []);
  const furnitureReferenceVertices = room ? room.shape_vertices : template ? templateVertices(template) : null;
  const shapeChanged = (room !== undefined || template !== undefined)
    && !sameRoomShape(furnitureReferenceVertices, withoutLayout ? null : vertices);
  const originalFurniture = room?.furniturePlacements ?? draftFurniture;
  const visibleFurniture = shapeChanged ? [] : originalFurniture;
  const hasUnsavedSettings = !!room && (shapeChanged || roomType !== room.room_type ||
    floorMaterial !== (room.floor_material ?? '') || JSON.stringify(openings) !== JSON.stringify(room.room_structures));
  const focused = useRef(false);
  useFocusEffect(useCallback(() => {
    focused.current = true;
    return () => { focused.current = false; };
  }, []));
  const cannotSave = saving || outlineDragging || editingTemplateFurniture || !!placement || openingIndex !== null || !roomType.trim();
  const editingOpening = openingIndex === null ? undefined : openings[openingIndex];

  function editsLocked() { return checkingPending || busy.current || !!pendingRequest.current || completed.current; }

  function toggleDropdown(dropdown: 'type' | 'floor') {
    if (editsLocked() || outlineDragging) return;
    setOpenDropdown(current => current === dropdown ? null : dropdown);
  }

  function selectRoomType(value: string) {
    if (editsLocked() || outlineDragging) return;
    setOpenDropdown(null);
    if (isLayoutlessRoomType(value) && value !== room?.room_type && (room?.existingFurniture.length || room?.room_structures.length)) {
      setFeedback('間取りなしに変更する前に、配置済みの家具・窓・ドアを確認してください。');
      return;
    }
    setRoomType(value);
    setEditingOutline(false);
    setOutlineDragging(false);
    outlineSnapshot.current = null;
    setPlacement(null);
    setOpeningIndex(null);
    setFeedback('');
  }

  function toggleOutlineEditor() {
    if (editsLocked() || outlineDragging) return;
    if (editingOutline) {
      outlineSnapshot.current = null;
      setEditingOutline(false);
      return;
    }
    outlineSnapshot.current = { vertices, openings, wall: wallIndex, removedOpeningCount };
    setOpenDropdown(null);
    setPlacement(null);
    setOpeningIndex(null);
    if (!vertices) setVertices(DEFAULT_ROOM_OUTLINE);
    setWallIndex(index => Math.max(0, index));
    setEditingOutline(true);
  }

  function cancelOutlineEditor() {
    if (editsLocked() || outlineDragging) return;
    const snapshot = outlineSnapshot.current;
    if (snapshot) {
      setVertices(snapshot.vertices);
      setOpenings(snapshot.openings);
      setWallIndex(snapshot.wall);
      setRemovedOpeningCount(snapshot.removedOpeningCount);
    }
    outlineSnapshot.current = null;
    setEditingOutline(false);
    setFeedback('');
  }

  function beginPlacement(kind: RoomOpening['structure_type'], index?: number) {
    if (editsLocked()) return;
    setPlacement({ kind, index });
    setOpeningIndex(null);
    setFeedback('');
  }

  function editOpening(index: number) {
    if (editsLocked()) return;
    setOpeningIndex(index);
    setWallIndex(locateOpening(walls, openings[index]));
    setWidth(String(openings[index].width));
    setPlacement(null);
    setFeedback('');
  }

  function storeOpening(opening: RoomOpening, index: number | undefined, wallIndex: number) {
    if (editsLocked()) return;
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
    if (editsLocked()) return;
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
    if (editsLocked() || !placement) return;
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
    if (editsLocked() || !editingOpening || openingIndex === null) return;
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
    if (checkingPending || (!pendingRequest.current && cannotSave) || busy.current || completed.current) return;
    const retrying = !!pendingRequest.current;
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
    const outside = savedVertices && !shapeChanged && (room?.existingFurniture ?? draftFurniture).find(item => !furnitureFitsOutline(item, savedVertices));
    if (outside) {
      setFeedback(`「${outside.name}」が新しい間取りに収まりません。「家具配置・編集」で移動または縮小してから、間取りを編集し直してください。`);
      return;
    }
    busy.current = true;
    outlineSnapshot.current = null;
    setEditingOutline(false);
    setSaving(true);
    onSavingChange?.(true);
    setFeedback('');
    let commitConfirmed = false;
    try {
      if (template && savedVertices && visibleFurniture.length > 0 && !pendingRequest.current) {
        const activeIds = await listActiveFurnitureCatalogIds();
        const unavailable = visibleFurniture.find(item => !activeIds.includes(item.catalog_id));
        if (unavailable) {
          setFeedback(`「${unavailable.name}」は現在追加できません。家具一覧を確認してください。`);
          return;
        }
      }
      if (template || pendingRequest.current) {
        if (!pendingRequest.current) {
          if (!ownerId || !template) throw new Error('Missing template owner');
          const request = await prepareTemplateRoomRequest({
            requestId: Crypto.randomUUID(), ownerId, templateId: template.id, roomType,
            vertices: savedVertices, openings: savedOpenings, floorMaterial: floorMaterial || null,
            furniture: savedVertices ? visibleFurniture : [], additionIds: savedVertices && !shapeChanged ? draftAdditionIds : [],
          });
          await storePendingTemplateRoom(request);
          pendingRequest.current = request;
          setPendingSnapshot(request);
          onPendingChange?.(true);
        }
        const request = pendingRequest.current;
        const id = await createTemplateRoom(request);
        commitConfirmed = true;
        await clearPendingTemplateRoom(request.ownerId, request.requestId);
        pendingRequest.current = null;
        setPendingSnapshot(null);
        onPendingChange?.(false);
        setRetryPending(false);
        completed.current = true;
        setIsCompleted(true);
        onCreated?.();
        if (focused.current) {
          if (request.vertices && template && !sameRoomShape(templateVertices(template), request.vertices)) {
            router.replace({ pathname: '/rooms/[roomId]/furniture', params: { roomId: id } });
          } else router.dismissTo('/');
        }
        return;
      }
      const id = await saveRoom(room, roomType, savedVertices, savedOpenings, floorMaterial || null);
      // Refresh the caller even if it is covered by another screen.
      if (onSaved) onSaved();
      else {
        completed.current = true;
        setIsCompleted(true);
        onCreated?.();
      }
      if (!focused.current) return;
      const furnitureRoute = { pathname: '/rooms/[roomId]/furniture' as const, params: { roomId: id } };
      if (savedVertices && (shapeChanged || !room?.isFurnitureConfigured)) {
        if (onSaved) router.push(furnitureRoute);
        else router.replace(furnitureRoute);
      } else {
        router.dismissTo('/');
      }
    } catch (error) {
      const code = typeof error === 'object' && error && 'code' in error && typeof error.code === 'string' ? error.code : '';
      const pending = pendingRequest.current;
      if (pending) {
        if (!commitConfirmed && !isUncertainRoomSaveError(error) && !(retrying && code === '42501')) {
          try {
            await clearPendingTemplateRoom(pending.ownerId, pending.requestId);
            pendingRequest.current = null;
            setPendingSnapshot(null);
            onPendingChange?.(false);
          } catch {
            // Keep the request if clearing its durable record did not succeed.
          }
        }
        if (pendingRequest.current) {
          setRetryPending(true);
          setFeedback(code === '42501' ? '前回の保存結果を確認するには、登録を始めたアカウントでログインし直してください。' : commitConfirmed ? '部屋は保存されました。端末の確認情報を解除するため、もう一度「部屋を保存」を押してください。' : '保存結果を確認できませんでした。内容を変更せず、もう一度「部屋を保存」を押してください。');
        } else {
          setRetryPending(false);
          setFeedback(code === '42501' ? '登録を始めたアカウントでログインし直してください。' : '部屋を保存できませんでした。内容を確認して、もう一度お試しください。');
        }
      } else {
        setFeedback(code === '40001'
          ? '部屋が別の操作で更新されました。画面を開き直してから編集してください。'
          : '部屋を保存できませんでした。接続や未確認の登録がないか確認してください。');
      }
    } finally {
      busy.current = false;
      setSaving(false);
      onSavingChange?.(false);
    }
  }

  if (saving || retryPending || isCompleted) {
    const request = pendingSnapshot;
    return (
      <View className="gap-4">
        <Text className="text-base font-semibold text-text-primary">{request?.name ?? roomType}</Text>
        {request?.vertices && <RoomOutlinePreview vertices={request.vertices} openings={request.openings}
          furniture={request.furniture} floorMaterial={request.floorMaterial} />}
        {isCompleted && <Text className="rounded-xl bg-primary-light p-3 text-primary-dark">部屋を保存しました。</Text>}
        {!isCompleted && !!feedback && <Text accessibilityRole="alert" className="rounded-xl bg-danger-light p-3 text-text-primary">{feedback}</Text>}
        {!isCompleted && <PrimaryButton label="部屋を保存" busy={saving} onPress={() => void save()} />}
        {room?.shape_vertices && <ScreenLink href={{ pathname: '/rooms/[roomId]/furniture', params: { roomId: room.id } }} label="家具配置・編集" disabled />}
      </View>
    );
  }

  if (editingTemplateFurniture && !withoutLayout && vertices && template) {
    return <View className="gap-4">
      <Text accessibilityRole="header" className="text-lg font-semibold text-text-primary">{template.name}の家具配置</Text>
      <FurnitureLayoutEditor key={template.id} roomId="template-draft" vertices={vertices} openings={openings}
        floorMaterial={floorMaterial} initialFurniture={draftFurniture} initialAdditionIds={draftAdditionIds} embedded
        parentScrollGesture={scrollGesture}
        onSaveDraft={(items, ids) => { if (editsLocked() || !focused.current) return; setDraftFurniture(items); setDraftAdditionIds(ids); setEditingTemplateFurniture(false); setFeedback(''); }}
        onCancelDraft={() => { if (!editsLocked()) setEditingTemplateFurniture(false); }} />
    </View>;
  }

  return (
    <View className="gap-5" pointerEvents={saving ? 'none' : 'auto'}>
      <View className="gap-5" pointerEvents={retryPending ? 'none' : 'auto'}>
      <RoomSettingDropdown label="部屋の種類" placeholder="種類を選ぶ" value={roomType} options={ROOM_TYPES}
        expanded={openDropdown === 'type'} onToggle={() => toggleDropdown('type')}
        onSelect={selectRoomType} />
      <RoomSettingDropdown label="床材" placeholder="床材を選ぶ" value={floorMaterial} options={floorOptions}
        expanded={openDropdown === 'floor'} onToggle={() => toggleDropdown('floor')}
        onSelect={value => { if (editsLocked()) return; setFloorMaterial(value); setOpenDropdown(null); }} />
      {withoutLayout ? <Text className="text-base text-text-primary">この場所は間取りなしで登録し、掃除一覧で管理できます。</Text> : (
      <View className="gap-3" onStartShouldSetResponderCapture={() => { if (!editsLocked()) setOpenDropdown(null); return false; }}>
        <View className="flex-row flex-wrap items-center justify-between gap-2">
          <Text accessibilityRole="header" className="text-lg font-semibold text-text-primary">部屋の形</Text>
          <Choice label={editingOutline ? '形の編集を閉じる' : vertices ? '形を編集' : '間取りを作る'}
            disabled={outlineDragging} onPress={toggleOutlineEditor} />
        </View>
        {editingOutline ? (
          <RoomOutlineEditor floorMaterial={floorMaterial}
            initialOutline={{ vertices: vertices ?? DEFAULT_ROOM_OUTLINE, openings, wall: wallIndex }}
            furniture={originalFurniture}
            furnitureReferenceVertices={furnitureReferenceVertices}
            dragging={outlineDragging}
            previouslyRemovedCount={removedOpeningCount}
            onChange={(outline, removedCount) => {
              if (editsLocked()) return;
              setVertices(outline.vertices);
              setOpenings(outline.openings);
              setWallIndex(outline.wall);
              setRemovedOpeningCount((outlineSnapshot.current?.removedOpeningCount ?? 0) + removedCount);
              setOpeningIndex(null);
              setPlacement(null);
              setFeedback('');
            }}
            onDraggingChange={setOutlineDragging}
            onCancel={cancelOutlineEditor}
          />
        ) : (
          <>
            {vertices && (
              <>
                <RoomOutlinePreview floorMaterial={floorMaterial} vertices={vertices} openings={openings} furniture={visibleFurniture}
                  selectedWall={placement ? -1 : wallIndex}
                  onWallPress={placement ? placeOnWall : undefined} onOpeningPress={editOpening} onOpeningDrop={dropOpening} />
                {!placement && openings.length > 0 && <Text className="text-sm text-text-secondary">窓・ドアは長押しして移動できます。</Text>}
                <View className="flex-row flex-wrap gap-2">
                  <Choice label="窓を追加" selected={placement?.kind === 'window' && placement.index === undefined} onPress={() => beginPlacement('window')} />
                  <Choice label="ドアを追加" selected={placement?.kind === 'door' && placement.index === undefined} onPress={() => beginPlacement('door')} />
                  {placement && <Choice label="配置をやめる" onPress={() => { if (editsLocked()) return; setPlacement(null); setFeedback(''); }} />}
                </View>
                {placement && <Text className="text-sm text-primary-dark">{OPENING_NAMES[placement.kind]}を置く位置を間取りの壁でタップしてください。</Text>}
                {!!feedback && placement && <Text accessibilityRole="alert" className="text-text-primary">{feedback}</Text>}
              </>
            )}
            <View className="flex-row flex-wrap gap-2">
              {vertices && openings.length === 0 && !room?.existingFurniture.length && draftFurniture.length === 0 && <Choice label="間取りなし" onPress={() => { if (editsLocked()) return; setVertices(null); setWallIndex(0); setPlacement(null); }} />}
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
                  if (editsLocked()) return;
                  if (openingIndex === index) {
                    setOpeningIndex(null);
                    setFeedback('');
                  } else {
                    editOpening(index);
                  }
                }} />
                <Choice label="削除" danger onPress={() => { if (editsLocked()) return; setOpenings(items => items.filter((_, i) => i !== index)); setOpeningIndex(null); setPlacement(null); setFeedback(''); }} />
              </View>
            );
          })}
          {editingOpening && openingIndex !== null && (
            <View className="gap-2 border-t border-border pt-3">
              <Text className="text-sm font-semibold text-text-primary">{OPENING_NAMES[editingOpening.structure_type]} {openingIndex + 1} の幅</Text>
              <Text className="text-sm text-text-secondary">最小幅 {MIN_OPENING_WIDTH}</Text>
              <TextInput accessibilityLabel="窓またはドアの幅" value={width} onChangeText={value => { if (!editsLocked()) setWidth(value); }} keyboardType="decimal-pad"
                returnKeyType="done" onSubmitEditing={resizeOpening} className={INPUT_CLASS} />
              <View className="flex-row flex-wrap gap-2">
                <Choice label="幅を反映" onPress={resizeOpening} />
                {locateOpening(walls, editingOpening) < 0 && <Choice label={`${OPENING_NAMES[editingOpening.structure_type]} ${openingIndex + 1} を再配置`}
                  onPress={() => beginPlacement(editingOpening.structure_type, openingIndex)} />}
                <Choice label="閉じる" onPress={() => { if (editsLocked()) return; setOpeningIndex(null); setFeedback(''); }} />
              </View>
            </View>
          )}
        </View>
      )}
      {template && !withoutLayout && vertices && !editingOutline && <View className="gap-3 rounded-2xl border border-border bg-surface p-4">
        <Text accessibilityRole="header" className="text-lg font-semibold text-text-primary">テンプレートの家具</Text>
        <Text className="text-sm text-text-secondary">{shapeChanged ? '部屋の保存後に家具を配置できます。' : `${visibleFurniture.length}点を配置。登録前に移動・回転・追加・削除できます。`}</Text>
        <Choice label="家具配置を編集" disabled={shapeChanged} onPress={() => { if (editsLocked() || shapeChanged) return; setOpenDropdown(null); setEditingTemplateFurniture(true); }} />
      </View>}
      </View>
      {shapeChanged && (room?.existingFurniture.length ?? draftFurniture.length) > 0 && (
        <Text className="rounded-xl bg-primary-light p-3 text-sm text-text-primary">部屋を保存すると、現在の家具配置がリセットされます。</Text>
      )}
      {!withoutLayout && !editingOutline && removedOpeningCount > 0 && (
        <Text accessibilityRole="alert" className="text-sm text-text-primary">新しい外周に収まらなかった窓・ドアが{removedOpeningCount}件あります。保存すると削除されます。</Text>
      )}
      {!!feedback && !placement && <Text accessibilityRole="alert" className="rounded-xl bg-danger-light p-3 text-text-primary">{feedback}</Text>}
      <PrimaryButton label="部屋を保存" disabled={cannotSave || isCompleted} busy={saving} onPress={() => void save()} />
      {room?.shape_vertices && <ScreenLink href={{ pathname: '/rooms/[roomId]/furniture', params: { roomId: room.id } }} label="家具配置・編集" disabled={saving || editingOutline || hasUnsavedSettings || !!placement || openingIndex !== null} />}
    </View>
  );
}
