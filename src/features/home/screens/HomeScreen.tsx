import { Link, router, useFocusEffect, type Href } from 'expo-router';
import ChevronRight from 'lucide-react-native/icons/chevron-right';
import Plus from 'lucide-react-native/icons/plus';
import { useCallback, useRef, useState } from 'react';
import { Image, Platform, Pressable, ScrollView, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useCSSVariable } from 'uniwind';

import { Skeleton, SkeletonBlock } from '../../../components/Skeleton';
import { supabase } from '../../../lib/supabase';
import { fetchFurnitureTargetIds } from '../../cleaning/cleaning-targets';
import { RoomLoading2D } from '../../rooms/components/RoomLoading2D';
import { RoomOutlinePreview } from '../../rooms/layout/RoomOutlinePreview';
import { listRooms, loadRoom, type RoomLayout } from '../../rooms/room-data';

const REGISTRATION_PREVIEW = require('../../../../assets/room-registration-preview.png');
const RISK_LABELS: Record<string, string> = { low: '低い', medium: 'やや高い', high: '高い' };
const ASSESSMENT_DATE = new Intl.DateTimeFormat('ja-JP', { month: 'long', day: 'numeric' });

type HomeAssessment = {
  risk_level: string;
  assessed_at: string;
  assessment_type: string;
  risk_factors: { id: string; title: string; description: string; score_contribution: number | null }[];
};

async function loadAssessment(roomId: string, signal: AbortSignal): Promise<HomeAssessment | null> {
  if (!supabase) throw new Error('Supabase is not configured.');

  const { data, error } = await supabase.from('risk_assessments')
    .select('risk_level,assessed_at,assessment_type,risk_factors(id,title,description,score_contribution)')
    .eq('room_id', roomId).eq('assessment_scope', 'room')
    .order('assessed_at', { ascending: false }).order('id').limit(1)
    .order('score_contribution', { referencedTable: 'risk_factors', ascending: false, nullsFirst: false })
    .abortSignal(signal).maybeSingle();
  if (error) throw error;
  return data;
}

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

export function HomeScreen() {
  const insets = useSafeAreaInsets();
  const buttonTextColor = useCSSVariable('--color-text-on-primary');
  const [room, setRoom] = useState<RoomLayout | 'failed' | null>();
  const [assessment, setAssessment] = useState<HomeAssessment | 'loading' | 'failed' | null>('loading');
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
        const firstRoom = rooms[0];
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
            const latest = await loadAssessment(layout.id, signal);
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
  const risk = latest && RISK_LABELS[latest.risk_level];
  let assessmentLabel = room === null ? '部屋未登録' : '未評価';
  if (assessment === 'failed') {
    assessmentLabel = '評価を取得できませんでした';
  } else if (latest) {
    assessmentLabel = latest.assessment_type === 'unavailable' || !risk ? '評価不能' : `ダニの繁殖しやすさ・${risk}`;
  }
  const topFactor = latest?.assessment_type === 'partial'
    ? latest.risk_factors.find(factor => factor.score_contribution !== null)?.title
    : latest?.risk_factors[0]?.title;
  const unscoredFactors = latest?.assessment_type === 'partial'
    ? latest.risk_factors.filter(factor => factor.score_contribution === null)
    : [];

  return (
    <View className="flex-1 bg-background" style={{ paddingTop: insets.top, paddingLeft: insets.left, paddingRight: insets.right }}>
      <ScrollView className="flex-1" bounces={false} contentContainerClassName="px-5 pb-3 pt-1">
        <View className="mx-auto w-full max-w-[28rem] gap-3">
          <View className="flex-row flex-wrap items-center justify-between gap-x-2 rounded-xl border border-border bg-surface px-3 py-2">
            <View className="min-w-32 flex-1 gap-0.5">
              <Text accessibilityRole="header" className="text-xs font-medium text-text-secondary">部屋の衛生状態</Text>
              {assessment === 'loading' ? (
                <Skeleton label="部屋の衛生状態を確認しています">
                  <SkeletonBlock className="mt-1 h-4 w-32" />
                </Skeleton>
              ) : <Text className="text-sm font-semibold text-text-primary">{assessmentLabel}</Text>}
              {latest && (
                <Text numberOfLines={1} className="text-xs text-text-secondary">
                  {ASSESSMENT_DATE.format(new Date(latest.assessed_at))}{latest.assessment_type === 'partial' ? '・暫定評価' : ''}{topFactor ? `・${topFactor}` : ''}
                </Text>
              )}
            </View>
            {latest && <HomeLink href="/risk-assessment" label="評価を見る" />}
            {savedRoom && <HomeLink href={{ pathname: '/environment/input', params: { roomId: savedRoom.id } }} label="環境情報を入力" />}
            {unscoredFactors.length > 0 && (
              <View className="mt-2 w-full gap-1 border-t border-border pt-2">
                <Text className="text-xs font-semibold text-text-primary">不足・未算出の要因</Text>
                {unscoredFactors.map(({ id, title, description }) => (
                  <Text key={id} className="text-xs text-text-secondary">{title}　{description}</Text>
                ))}
              </View>
            )}
          </View>

          <View>
            <View className="min-h-11 flex-row items-center justify-between gap-2">
              <Text accessibilityRole="header" className="flex-1 text-lg font-bold text-text-primary">{savedRoom?.name ?? '間取り'}</Text>
              {savedRoom && (
                <HomeLink href={{ pathname: '/rooms/[roomId]', params: { roomId: savedRoom.id } }} label="間取りを編集" />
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
                    <Text className="text-2xl font-bold text-text-on-primary">部屋を登録</Text>
                  </Pressable>
                </Link>
              </View>
            ) : (
              <View className="min-h-56 justify-center overflow-hidden rounded-2xl border border-border bg-surface py-2">
                {savedRoom?.shape_vertices ? (
                  <View className="mx-auto w-full max-w-[15rem]">
                    <RoomOutlinePreview
                      frameless
                      floorMaterial={savedRoom.floor_material}
                      vertices={savedRoom.shape_vertices}
                      openings={savedRoom.room_structures}
                      furniture={savedRoom.furniturePlacements}
                      onFurniturePress={targetIds && (furnitureId => {
                        const targetId = targetIds.get(furnitureId);
                        router.navigate(targetId
                          ? { pathname: '/cleaning/[targetId]/record', params: { targetId, from: 'home' } }
                          : { pathname: '/cleaning', params: { furnitureId } });
                      })}
                    />
                  </View>
                ) : room === undefined ? <RoomLoading2D /> : (
                  <Text className="px-4 py-3 text-center text-sm text-text-primary">
                    {room === 'failed' ? '間取りを読み込めませんでした。' : '間取りが設定されていません。'}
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

          <View className="flex-row flex-wrap items-center justify-between gap-x-2 rounded-xl border border-border bg-surface px-3 py-2">
            <View className="min-w-28 flex-1 gap-0.5">
              <Text accessibilityRole="header" className="text-sm font-semibold text-text-primary">今日の掃除</Text>
              <Text className="text-xs text-text-secondary">
                {savedRoom?.furniturePlacements.length ? '間取りの家具をタップして掃除を記録' : '掃除一覧から清掃の記録を確認'}
              </Text>
            </View>
            <HomeLink href={{ pathname: '/cleaning', params: { furnitureId: '' } }} label="掃除一覧" />
          </View>
        </View>
      </ScrollView>
    </View>
  );
}
