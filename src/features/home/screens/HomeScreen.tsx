import { Link, router, useFocusEffect, type Href } from 'expo-router';
import ChartNoAxesCombined from 'lucide-react-native/icons/chart-no-axes-combined';
import ChevronRight from 'lucide-react-native/icons/chevron-right';
import CircleAlert from 'lucide-react-native/icons/circle-alert';
import List from 'lucide-react-native/icons/list';
import Plus from 'lucide-react-native/icons/plus';
import Thermometer from 'lucide-react-native/icons/thermometer';
import { useCallback, useRef, useState } from 'react';
import { Image, Platform, Pressable, ScrollView, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useCSSVariable } from 'uniwind';

import { Skeleton, SkeletonBlock } from '../../../components/Skeleton';
import { loadAssessment, type Assessment } from '../../risk-assessment/assessment';
import { fetchFurnitureTargetIds } from '../../cleaning/cleaning-targets';
import { CleaningTargetRow } from '../../cleaning/components/CleaningTargetRow';
import { getLocalDayBounds } from '../../cleaning/maintenance-logs';
import { priorityLevel, todayPriorities } from '../../risk-assessment/maintenance';
import { RoomLoading2D } from '../../rooms/components/RoomLoading2D';
import { RoomLoading3D } from '../../rooms/components/RoomLoading3D';
import { RoomViewModeSwitch, type RoomViewMode } from '../../rooms/components/RoomViewModeSwitch';
import { hitFurniture } from '../../rooms/layout/layout-geometry';
import { RoomOutlinePreview } from '../../rooms/layout/RoomOutlinePreview';
import { Room3DPreview } from '../../rooms/layout/three-dimensional/Room3DPreview';
import { listRooms, loadRoom, type RoomLayout } from '../../rooms/room-data';

const REGISTRATION_PREVIEW = require('../../../../assets/room-registration-preview.png');
function HomeLink({ href, label }: { href: Href; label: string }) {
  const color = String(useCSSVariable('--color-primary-dark'));

  return (
    <Link href={href} asChild>
      <Pressable accessibilityRole="link" className="min-h-11 shrink flex-row items-center gap-1 rounded-lg px-1.5 active:bg-primary-light">
        <Text className="shrink text-sm font-semibold text-primary-dark">{label}</Text>
        <ChevronRight size={16} color={color} />
      </Pressable>
    </Link>
  );
}

function AssessmentActions({ roomId }: { roomId: string }) {
  const accent = String(useCSSVariable('--color-primary-dark'));
  return (
    <View className="flex-row flex-wrap gap-2">
      <Link href={{ pathname: '/environment/input', params: { roomId } }} asChild>
        <Pressable accessibilityRole="link"
          className="min-h-11 min-w-28 flex-1 flex-row items-center justify-center gap-1 rounded-xl border border-border px-2 active:bg-background">
          <Thermometer size={17} color={accent} />
          <Text className="shrink text-center text-sm font-semibold text-primary-dark">温湿度を入力</Text>
        </Pressable>
      </Link>
      <Link href={{ pathname: '/analytics', params: { roomId } }} asChild>
        <Pressable accessibilityRole="link"
          className="min-h-11 min-w-28 flex-1 flex-row items-center justify-center gap-1 rounded-xl bg-primary-light px-2 active:opacity-70">
          <ChartNoAxesCombined size={17} color={accent} />
          <Text className="shrink text-center text-sm font-semibold text-primary-dark">分析を見る</Text>
        </Pressable>
      </Link>
    </View>
  );
}

export function HomeScreen() {
  const insets = useSafeAreaInsets();
  const buttonTextColor = useCSSVariable('--color-text-on-primary');
  const [room, setRoom] = useState<RoomLayout | 'failed' | null>();
  const [viewMode, setViewMode] = useState<RoomViewMode>('3d');
  const [showFurnitureList, setShowFurnitureList] = useState(false);
  const [assessment, setAssessment] = useState<Assessment | 'loading' | 'failed' | null>('loading');
  const [targetIds, setTargetIds] = useState<Map<string, string>>();
  const request = useRef<AbortController | null>(null);
  const assessmentRoomId = useRef<string | undefined>(undefined);

  const reload = useCallback(() => {
    request.current?.abort();
    const controller = new AbortController();
    request.current = controller;
    const { signal } = controller;

    async function refresh() {
      try {
        const rooms = await listRooms();
        if (signal.aborted) return;
        const firstRoom = rooms.find(room => room.layout_enabled) ?? rooms[0];
        const layout = firstRoom ? await loadRoom(firstRoom.id) : null;
        if (signal.aborted) return;
        setRoom(layout);

        if (layout) {
          if (assessmentRoomId.current !== layout.id) {
            assessmentRoomId.current = layout.id;
            setAssessment('loading');
          }
          if (layout.furniturePlacements.length) {
            void fetchFurnitureTargetIds(layout.id, signal).then(
              ids => { if (!signal.aborted) setTargetIds(ids); },
              () => { if (!signal.aborted) setTargetIds(new Map()); },
            );
          }
          try {
            const latest = await loadAssessment(layout, signal);
            if (!signal.aborted) setAssessment(latest);
          } catch {
            if (!signal.aborted) setAssessment('failed');
          }
        } else {
          assessmentRoomId.current = undefined;
          setAssessment(null);
        }
      } catch {
        if (signal.aborted) return;
        assessmentRoomId.current = undefined;
        setRoom('failed');
        setAssessment('failed');
      }
    }

    void refresh();
  }, []);

  useFocusEffect(useCallback(() => {
    reload();
    return () => request.current?.abort();
  }, [reload]));

  const savedRoom = room && room !== 'failed' ? room : null;
  const latest = typeof assessment === 'object' ? assessment : null;
  const danger = useCSSVariable('--color-danger');
  const accent = useCSSVariable('--color-primary-dark');
  const placements = savedRoom?.furniturePlacements ?? [];
  const visibleWarnings = new Set(latest?.warningIds);
  const coveredWarnings = placements.filter(item =>
    visibleWarnings.has(item.id) && hitFurniture(placements, item)?.id !== item.id);
  for (const item of coveredWarnings) visibleWarnings.delete(item.id);
  const furnitureLinks = viewMode === '3d' ? (showFurnitureList ? placements : []) : coveredWarnings;
  const openFurniture = targetIds && ((furnitureId: string) => {
    const targetId = targetIds.get(furnitureId);
    router.navigate(targetId
      ? { pathname: '/cleaning/[targetId]/record', params: { targetId, from: 'home' } }
      : { pathname: '/cleaning', params: { furnitureId } });
  });
  const priorities = latest ? todayPriorities(latest.tasks, Date.parse(getLocalDayBounds().start)) : [];
  const assessmentLabel = room === null ? '部屋未登録'
    : assessment === 'failed' || room === 'failed' ? '取得できません'
    : latest && (latest.warnings.length || latest.due.length || latest.climate.favorable) ? '要注意'
    : latest?.reading === undefined ? '取得できません'
    : latest.climate.df === null || !latest.tasks.some(task => task.ratio !== null) ? 'データ不足'
    : '良好';
  const needsCare = assessmentLabel === '要注意';
  const measured = latest?.reading ? new Date(latest.reading.measured_at) : null;

  return (
    <View className="flex-1 bg-background" style={{ paddingTop: insets.top, paddingLeft: insets.left, paddingRight: insets.right }}>
      <ScrollView className="flex-1" bounces={false} contentContainerClassName="px-5 pb-3 pt-1">
        <View className="mx-auto w-full max-w-[28rem] gap-3">
          <View className="gap-3 rounded-2xl border border-border bg-surface p-4">
            <View className="flex-row flex-wrap items-center justify-between gap-2">
              <View className="gap-1">
                <Text accessibilityRole="header" className="text-xs font-medium text-text-secondary">部屋の衛生状態</Text>
                {assessment === 'loading' ? (
                  <Skeleton label="部屋の衛生状態を確認しています">
                    <SkeletonBlock className="h-7 w-24" />
                  </Skeleton>
                ) : (
                  <Text className={needsCare ? 'text-xl font-bold text-danger-dark' : 'text-xl font-bold text-text-primary'}>
                    {assessmentLabel === '良好' ? 'おおむね良好' : assessmentLabel}
                  </Text>
                )}
              </View>
              {measured && (
                <Text className="text-xs text-text-secondary">
                  室内記録 {measured.getFullYear() !== new Date().getFullYear() && measured.getFullYear() + '年'}{measured.getMonth() + 1}月{measured.getDate()}日
                </Text>
              )}
            </View>
            {savedRoom && <AssessmentActions roomId={savedRoom.id} />}
          </View>

          <View>
            <View className="min-h-11 flex-row items-center justify-between gap-2">
              <Text accessibilityRole="header" className="flex-1 text-lg font-bold text-text-primary">{savedRoom?.name ?? '間取り'}</Text>
              {savedRoom && (
                <HomeLink href={{ pathname: '/rooms/[roomId]', params: { roomId: savedRoom.id } }} label={savedRoom.shape_vertices ? '間取りを編集' : '部屋を編集'} />
              )}
            </View>
            {room === null ? (
              <View className="min-h-56 items-center justify-center overflow-hidden rounded-2xl border border-border bg-surface">
                <Image
                  accessible={false}
                  source={REGISTRATION_PREVIEW}
                  blurRadius={Platform.OS === 'ios' ? 6 : 3}
                  resizeMode="contain"
                  className="absolute inset-0 h-full w-full opacity-45"
                />
                <Link href="/rooms/new" asChild>
                  <Pressable accessibilityRole="link" className="min-h-12 flex-row items-center justify-center gap-2 rounded-full bg-button-primary px-5 py-2 active:bg-button-primary-pressed">
                    <Plus size={21} color={String(buttonTextColor)} />
                    <Text className="text-base font-bold text-text-on-primary">部屋を登録</Text>
                  </Pressable>
                </Link>
              </View>
            ) : savedRoom && !savedRoom.shape_vertices ? (
              <View className="gap-2 rounded-xl border border-border bg-surface p-3">
                <Text className="text-sm text-text-primary">掃除一覧からこの部屋を管理できます。</Text>
                <HomeLink href={{ pathname: '/cleaning', params: { roomId: savedRoom.id, furnitureId: '' } }} label="この部屋の掃除一覧" />
              </View>
            ) : (
              <View className="min-h-56 gap-1 justify-center overflow-hidden rounded-2xl border border-border bg-surface p-2">
                <View className="flex-row items-center justify-between">
                  <RoomViewModeSwitch value={viewMode} onChange={mode => {
                    setViewMode(mode);
                    setShowFurnitureList(false);
                  }} />
                  {viewMode === '3d' && placements.length > 0 && (
                    <Pressable accessibilityRole="button" accessibilityLabel="家具を選択"
                      accessibilityState={{ expanded: showFurnitureList }}
                      onPress={() => setShowFurnitureList(value => !value)}
                      className={`size-11 items-center justify-center rounded-xl border border-border ${showFurnitureList ? 'bg-primary-light' : 'active:bg-primary-light'}`}>
                      <List size={20} color={String(accent)} />
                    </Pressable>
                  )}
                </View>
                {savedRoom?.shape_vertices ? (
                  <View className={viewMode === '3d' ? 'mx-auto w-full max-w-[24rem]' : 'mx-auto w-full max-w-[15rem]'}>
                    {viewMode === '3d' ? (
                      <Room3DPreview key={savedRoom.id + savedRoom.updated_at}
                        floorMaterial={savedRoom.floor_material}
                        vertices={savedRoom.shape_vertices}
                        openings={savedRoom.room_structures}
                        furniture={savedRoom.furniturePlacements}
                        warningIds={latest?.warningIds}
                        onFurniturePress={openFurniture}
                        onReturnTo2D={() => { setViewMode('2d'); setShowFurnitureList(false); }}
                      />
                    ) : (
                      <RoomOutlinePreview
                        frameless
                        floorMaterial={savedRoom.floor_material}
                        vertices={savedRoom.shape_vertices}
                        openings={savedRoom.room_structures}
                        furniture={savedRoom.furniturePlacements}
                        warningIds={visibleWarnings}
                        onFurniturePress={openFurniture}
                      />
                    )}
                    {furnitureLinks.map(item => {
                      const needsCleaning = latest?.warningIds.has(item.id);
                      return (
                        <Pressable key={item.id} accessibilityRole="button" disabled={!openFurniture}
                          accessibilityState={{ disabled: !openFurniture }}
                          accessibilityLabel={`${item.name}の清掃を記録${needsCleaning ? '、優先して掃除' : ''}`}
                          className="min-h-11 flex-row items-center gap-2 rounded-lg px-2 active:bg-primary-light"
                          onPress={() => openFurniture?.(item.id)}>
                          {needsCleaning && <CircleAlert size={20} color={String(danger)} />}
                          <Text className="flex-1 font-semibold text-text-primary">{item.name}</Text>
                          <Text className={openFurniture ? 'font-semibold text-primary-dark' : 'font-semibold text-text-disabled'}>記録</Text>
                        </Pressable>
                      );
                    })}
                  </View>
                ) : room === undefined ? (viewMode === '3d' ? <RoomLoading3D /> : <RoomLoading2D />) : (
                  <Text className="px-4 py-3 text-center text-sm text-text-primary">
                    間取りを読み込めませんでした。
                  </Text>
                )}
                {room === 'failed' && (
                  <Pressable accessibilityRole="button" className="min-h-11 justify-center self-center rounded-lg px-2 active:bg-primary-light" onPress={() => {
                    setRoom(undefined);
                    reload();
                  }}>
                    <Text className="font-semibold text-primary-dark">再読み込み</Text>
                  </Pressable>
                )}
              </View>
            )}
          </View>

          <View className="gap-2">
            <View className="flex-row items-center justify-between">
              <Text accessibilityRole="header" className="text-lg font-bold text-text-primary">今日の掃除</Text>
              <HomeLink href={{ pathname: '/cleaning', params: { furnitureId: '' } }} label="掃除一覧" />
            </View>
            {priorities.map((task, index) => (
              <CleaningTargetRow key={task.target.id + task.activity}
                target={{ id: task.target.id, name: task.target.name, default_activity_type: task.activity }}
                priority={{ rank: index + 1, level: priorityLevel(task) }}
                previous={task.last} onRecorded={reload} />
            ))}
            {!priorities.length && (
              <Text className="text-sm text-text-secondary">{assessment === 'loading' ? '記録を確認しています…'
                : latest?.tasks.some(task => task.ratio !== null) ? '今日のおすすめはすべて記録済みです。'
                : '掃除一覧で記録すると、優先したい作業がここに表示されます。'}</Text>
            )}
          </View>
        </View>
      </ScrollView>
    </View>
  );
}
