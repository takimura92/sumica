import { useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, Text, View } from 'react-native';
import { useCSSVariable } from 'uniwind';

import { ScreenLayout } from '../../../components/ScreenLayout';
import { ScreenLink } from '../../../components/ScreenLink';
import { useAuth } from '../../auth/AuthProvider';
import { getOutdoorWeather, WeatherLookupError } from '../get-outdoor-weather';
import { getSavedRegionId, listRegions, RegionSettingsError, saveRegion } from '../regions';
import type { OutdoorWeather, Region } from '../types';

export function RegionSettingsScreen() {
  const { session, isLoading: isAuthLoading } = useAuth();
  const userId = session?.user.id;
  const loadingColor = useCSSVariable('--color-text-disabled');
  const [regions, setRegions] = useState<Region[]>([]);
  const [prefecture, setPrefecture] = useState('');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [savedId, setSavedId] = useState<string | null>(null);
  const [weather, setWeather] = useState<OutdoorWeather | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [saveMessage, setSaveMessage] = useState<string | null>(null);
  const [weatherError, setWeatherError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [loadedUserId, setLoadedUserId] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [isWeatherLoading, setIsWeatherLoading] = useState(false);
  const isSavingRef = useRef(false);
  const weatherRequest = useRef(0);

  useEffect(() => {
    if (isAuthLoading) return;
    if (!userId) return;
    let active = true;
    void (async () => {
      await Promise.resolve();
      if (!active) return;
      setIsLoading(true);
      setLoadedUserId(null);
      setRegions([]);
      setPrefecture('');
      setSelectedId(null);
      setSavedId(null);
      setWeather(null);
      setLoadError(null);
      try {
        const [nextRegions, nextSavedId] = await Promise.all([listRegions(), getSavedRegionId(userId)]);
        if (!active) return;
        setRegions(nextRegions);
        setSavedId(nextSavedId);
        const saved = nextRegions.find(region => region.id === nextSavedId);
        if (saved) { setPrefecture(saved.prefecture); setSelectedId(saved.id); }
        else if (nextSavedId) setLoadError('保存済みの市区町村がマスターに見つかりません。');
      } catch (cause) {
        if (active) setLoadError(cause instanceof RegionSettingsError ? cause.message : '地域を読み込めませんでした。');
      } finally { if (active) { setLoadedUserId(userId); setIsLoading(false); } }
    })();
    return () => { active = false; weatherRequest.current += 1; };
  }, [userId, isAuthLoading]);

  useEffect(() => {
    if (!savedId) return;
    const request = ++weatherRequest.current;
    void (async () => {
      await Promise.resolve();
      if (request !== weatherRequest.current) return;
      setWeather(null); setWeatherError(null); setIsWeatherLoading(true);
      try {
        const result = await getOutdoorWeather(savedId);
        if (request === weatherRequest.current) setWeather(result);
      } catch (cause) {
        if (request === weatherRequest.current) setWeatherError(cause instanceof WeatherLookupError ? cause.message : '気象情報を取得できませんでした。');
      } finally { if (request === weatherRequest.current) setIsWeatherLoading(false); }
    })();
    return () => { weatherRequest.current += 1; };
  }, [savedId]);

  const prefectures = useMemo(() => [...new Set(regions.map(region => region.prefecture))], [regions]);
  const municipalities = useMemo(() => regions.filter(region => region.prefecture === prefecture), [regions, prefecture]);
  const selected = regions.find(region => region.id === selectedId);
  const saved = regions.find(region => region.id === savedId);
  const isReady = !!session && !isLoading && loadedUserId === userId;

  async function handleSave() {
    if (isSavingRef.current || !session || !selectedId) return;
    isSavingRef.current = true; setIsSaving(true); setSaveMessage(null);
    try {
      await saveRegion(session.user.id, selectedId);
      setSavedId(selectedId);
      setSaveMessage('地域設定を保存しました。');
    } catch (cause) {
      setSaveMessage(cause instanceof RegionSettingsError ? cause.message : '地域設定を保存できませんでした。');
    } finally { isSavingRef.current = false; setIsSaving(false); }
  }

  return <ScreenLayout title="地域設定">
    <Text className="text-center text-base text-text-primary">都道府県と市区町村を選択して、屋外の気象情報を確認できます。</Text>
    {isAuthLoading || (session && !isReady) ? <Text className="text-base text-text-secondary">保存済みの地域を読み込み中...</Text> : null}
    {!isAuthLoading && !session ? <Text accessibilityRole="alert" className="text-base text-text-primary">地域設定にはログインが必要です。</Text> : null}
    {isReady && loadError ? <Text accessibilityRole="alert" className="rounded-xl bg-danger-light p-3 text-base text-text-primary">{loadError}</Text> : null}
    {isReady && regions.length === 0 && !loadError ? <Text className="text-base text-text-secondary">市区町村マスターが未登録です。管理者にお問い合わせください。</Text> : null}
    {isReady && regions.length > 0 ? <>
      <Text className="text-base font-medium text-text-primary">都道府県</Text>
      <ScrollView horizontal className="max-h-14" contentContainerClassName="gap-2">
        {prefectures.map(value => <Pressable key={value} accessibilityRole="button" accessibilityState={{ selected: value === prefecture }} onPress={() => { setPrefecture(value); setSelectedId(null); setSaveMessage(null); }} className={value === prefecture ? 'rounded-xl bg-primary px-4 py-3' : 'rounded-xl border border-border bg-surface px-4 py-3'}><Text className={value === prefecture ? 'text-text-on-primary' : 'text-text-primary'}>{value}</Text></Pressable>)}
      </ScrollView>
      <Text className="text-base font-medium text-text-primary">市区町村</Text>
      {prefecture ? <ScrollView className="max-h-48"><View className="flex-row flex-wrap gap-2">
        {municipalities.map(region => <Pressable key={region.id} accessibilityRole="button" accessibilityState={{ selected: region.id === selectedId }} onPress={() => { setSelectedId(region.id); setSaveMessage(null); }} className={region.id === selectedId ? 'rounded-xl bg-primary px-4 py-3' : 'rounded-xl border border-border bg-surface px-4 py-3'}><Text className={region.id === selectedId ? 'text-text-on-primary' : 'text-text-primary'}>{region.municipality}</Text></Pressable>)}
      </View></ScrollView> : <Text className="text-base text-text-secondary">都道府県を選択してください。</Text>}
      <Pressable accessibilityRole="button" accessibilityState={{ disabled: !selectedId || isSaving, busy: isSaving }} disabled={!selectedId || isSaving} onPress={handleSave} className={!selectedId || isSaving ? 'min-h-14 items-center justify-center rounded-xl bg-button-disabled px-4' : 'min-h-14 items-center justify-center rounded-xl bg-button-primary px-4 active:bg-button-primary-pressed'}>
        {isSaving ? <ActivityIndicator color={loadingColor} /> : <Text className="text-xl font-bold text-text-on-primary">地域を保存する</Text>}
      </Pressable>
      {saveMessage ? <Text accessibilityRole="alert" className="text-base text-text-primary">{saveMessage}</Text> : null}
    </> : null}
    {isReady ? <View className="gap-3 rounded-xl border border-border bg-surface p-4">
      <Text className="text-lg font-semibold text-text-primary">設定済み地域と屋外の気象情報</Text>
      <Text className="text-base text-text-primary">地域：{saved ? `${saved.prefecture}${saved.municipality}` : '未設定'}</Text>
      <Text className="text-base text-text-primary">選択中：{selected ? `${selected.prefecture}${selected.municipality}` : '未選択'}</Text>
      {isWeatherLoading ? <Text className="text-base text-text-secondary">気象情報を取得中...</Text> : null}
      {weatherError ? <Text accessibilityRole="alert" className="text-base text-text-primary">{weatherError}</Text> : null}
      <Text className="text-base text-text-primary">屋外の気温：{weather ? `${weather.temperatureCelsius} ℃` : '未取得'}</Text>
      <Text className="text-base text-text-primary">屋外の湿度：{weather ? `${weather.humidityPercent} %` : '未取得'}</Text>
      <Text className="text-sm text-text-secondary">気温・湿度は屋外の値です。室内の実測値ではありません。</Text>
    </View> : null}
    <ScreenLink href="/settings" label="設定へ戻る" dismissTo />
  </ScreenLayout>;
}
