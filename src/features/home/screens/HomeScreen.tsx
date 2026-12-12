import { Link, useFocusEffect, type Href } from 'expo-router';
import Bell from 'lucide-react-native/icons/bell';
import ChevronRight from 'lucide-react-native/icons/chevron-right';
import Plus from 'lucide-react-native/icons/plus';
import { useCallback, useRef, useState } from 'react';
import { Image, Platform, Pressable, ScrollView, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useCSSVariable } from 'uniwind';

import { supabase } from '../../../lib/supabase';
import { RoomOutlinePreview } from '../../rooms/layout/RoomOutlinePreview';
import { listRooms, loadRoom, type RoomLayout } from '../../rooms/room-data';

const REGISTRATION_PREVIEW = require('../../../../assets/room-registration-preview.png');
const SUMICA_LOGO = require('../../../../assets/sumica-logo.png');
const RISK_LABELS: Record<string, string> = { low: '低い', medium: 'やや高い', high: '高い' };
const ASSESSMENT_DATE = new Intl.DateTimeFormat('ja-JP', { month: 'long', day: 'numeric' });

type HomeAssessment = {
  risk_level: string;
  assessed_at: string;
  assessment_type: string;
  risk_factors: { title: string }[];
};

async function loadAssessment(roomId: string, signal: AbortSignal): Promise<HomeAssessment | null> {
  if (!supabase) throw new Error('Supabase is not configured.');

  const { data, error } = await supabase.from('risk_assessments')
    .select('risk_level,assessed_at,assessment_type,risk_factors(title)')
    .eq('room_id', roomId).eq('assessment_scope', 'room')
    .order('assessed_at', { ascending: false }).order('id').limit(1)
    .order('score_contribution', { referencedTable: 'risk_factors', ascending: false, nullsFirst: false })
    .limit(1, { referencedTable: 'risk_factors' })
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
  const [buttonTextColor, accentColor] = useCSSVariable(['--color-text-on-primary', '--color-primary-dark']);
  const [room, setRoom] = useState<RoomLayout | 'failed' | null>();
  const [assessment, setAssessment] = useState<HomeAssessment | 'failed' | null>(null);
  const request = useRef<AbortController | null>(null);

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
        setAssessment(null);

        if (layout) {
          try {
            const latest = await loadAssessment(layout.id, signal);
            if (!signal.aborted) setAssessment(latest);
          } catch {
            if (!signal.aborted) setAssessment('failed');
          }
        }
      } catch {
        if (signal.aborted) return;
        setRoom('failed');
        setAssessment(null);
      }
    }

    void refresh();
  }, []);

  useFocusEffect(useCallback(() => {
    reload();
    return () => request.current?.abort();
  }, [reload]));

  const savedRoom = room && room !== 'failed' ? room : null;
  const latest = assessment === 'failed' ? null : assessment;
  const risk = latest && RISK_LABELS[latest.risk_level];
  const topFactor = latest?.risk_factors[0]?.title;

  return (
    <View className="flex-1 bg-background" style={{ paddingTop: insets.top, paddingLeft: insets.left, paddingRight: insets.right }}>
      <ScrollView className="flex-1" bounces={false} contentContainerClassName="px-5 pb-3 pt-1">
        <View className="mx-auto w-full max-w-[28rem] gap-3">
          <View className="min-h-12 flex-row items-center justify-between gap-3">
            <View accessible accessibilityRole="header" accessibilityLabel="sumica" className="h-9 w-36 items-center justify-center overflow-hidden">
              <Image accessible={false} source={SUMICA_LOGO} className="absolute size-[248px]" />
            </View>
            <Link href="/settings/notifications" asChild>
              <Pressable accessibilityRole="link" accessibilityLabel="通知設定" className="size-11 items-center justify-center rounded-full active:bg-primary-light">
                <Bell size={21} color={String(accentColor)} />
              </Pressable>
            </Link>
          </View>

          <View className="flex-row flex-wrap items-center justify-between gap-x-2 rounded-xl border border-border bg-surface px-3 py-2">
            <View className="min-w-32 flex-1 gap-0.5">
              <Text accessibilityRole="header" className="text-xs font-medium text-text-secondary">お部屋の衛生状態</Text>
              <Text className="text-sm font-semibold text-text-primary">
                {risk ? `ダニの繁殖しやすさ・${risk}` : assessment === 'failed' ? '評価を取得できませんでした' : '未評価'}
              </Text>
              {latest && (
                <Text numberOfLines={1} className="text-xs text-text-secondary">
                  {ASSESSMENT_DATE.format(new Date(latest.assessed_at))}{latest.assessment_type === 'partial' ? '・暫定評価' : ''}{topFactor ? `・${topFactor}` : ''}
                </Text>
              )}
            </View>
            <HomeLink href={latest ? '/risk-assessment' : '/environment/input'} label={latest ? '評価を見る' : '環境情報を入力'} />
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
                      vertices={savedRoom.shape_vertices}
                      openings={savedRoom.room_structures}
                      furniture={savedRoom.furniturePlacements}
                    />
                  </View>
                ) : (
                  <Text className="px-4 py-3 text-center text-sm text-text-primary">
                    {room === undefined ? '間取りを読み込み中です。' : room === 'failed' ? '間取りを読み込めませんでした。' : '間取りが設定されていません。'}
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
              <Text className="text-xs text-text-secondary">掃除予定は準備中です</Text>
            </View>
            <HomeLink href="/cleaning" label="掃除一覧" />
          </View>
        </View>
      </ScrollView>
    </View>
  );
}
