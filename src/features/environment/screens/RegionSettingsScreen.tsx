import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, Text, TextInput, View } from 'react-native';
import { useCSSVariable } from 'uniwind';

import { ScreenLayout } from '../../../components/ScreenLayout';
import { ScreenLink } from '../../../components/ScreenLink';
import { useAuth } from '../../auth/AuthProvider';
import { getOutdoorWeather, WeatherLookupError } from '../get-outdoor-weather';
import { findRegion, getRegion, getSavedRegionId, RegionSettingsError, saveRegion } from '../regions';
import type { OutdoorWeather, Region } from '../types';

export function RegionSettingsScreen() {
  const { session, isLoading: isAuthLoading } = useAuth();
  const userId = session?.user.id;
  const loadingColor = useCSSVariable('--color-text-disabled');
  const [prefecture, setPrefecture] = useState('');
  const [municipality, setMunicipality] = useState('');
  const [matchedRegion, setMatchedRegion] = useState<Region | null>(null);
  const [savedRegion, setSavedRegion] = useState<Region | null>(null);
  const [weather, setWeather] = useState<OutdoorWeather | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [lookupError, setLookupError] = useState<string | null>(null);
  const [saveMessage, setSaveMessage] = useState<string | null>(null);
  const [weatherError, setWeatherError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [loadedUserId, setLoadedUserId] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [isLookingUp, setIsLookingUp] = useState(false);
  const [isWeatherLoading, setIsWeatherLoading] = useState(false);
  const isSavingRef = useRef(false);
  const weatherRequest = useRef(0);
  const lookupRequest = useRef(0);
  const savedRegionId = savedRegion?.id;

  useEffect(() => {
    if (isAuthLoading) return;
    if (!userId) return;
    let active = true;
    void (async () => {
      await Promise.resolve();
      if (!active) return;
      setIsLoading(true);
      setLoadedUserId(null);
      setPrefecture('');
      setMunicipality('');
      setMatchedRegion(null);
      setSavedRegion(null);
      setWeather(null);
      setLoadError(null);
      setLookupError(null);
      try {
        const savedId = await getSavedRegionId(userId);
        const saved = savedId ? await getRegion(savedId) : null;
        if (!active) return;
        setSavedRegion(saved);
        if (saved) { setPrefecture(saved.prefecture); setMunicipality(saved.municipality); setMatchedRegion(saved); }
        else if (savedId) setLoadError('保存済みの市区町村がマスターに見つかりません。');
      } catch (cause) {
        if (active) setLoadError(cause instanceof RegionSettingsError ? cause.message : '地域を読み込めませんでした。');
      } finally { if (active) { setLoadedUserId(userId); setIsLoading(false); } }
    })();
    return () => { active = false; weatherRequest.current += 1; lookupRequest.current += 1; };
  }, [userId, isAuthLoading]);

  useEffect(() => {
    if (!savedRegionId) return;
    const request = ++weatherRequest.current;
    void (async () => {
      await Promise.resolve();
      if (request !== weatherRequest.current) return;
      setWeather(null); setWeatherError(null); setIsWeatherLoading(true);
      try {
        const result = await getOutdoorWeather(savedRegionId);
        if (request === weatherRequest.current) setWeather(result);
      } catch (cause) {
        if (request === weatherRequest.current) setWeatherError(cause instanceof WeatherLookupError ? cause.message : '気象情報を取得できませんでした。');
      } finally { if (request === weatherRequest.current) setIsWeatherLoading(false); }
    })();
    return () => { weatherRequest.current += 1; };
  }, [savedRegionId]);

  const isReady = !!session && !isLoading && loadedUserId === userId;

  function changePrefecture(value: string) {
    lookupRequest.current += 1;
    setPrefecture(value);
    setMatchedRegion(null);
    setLookupError(null);
    setSaveMessage(null);
    setIsLookingUp(false);
  }

  function changeMunicipality(value: string) {
    lookupRequest.current += 1;
    setMunicipality(value);
    setMatchedRegion(null);
    setLookupError(null);
    setSaveMessage(null);
    setIsLookingUp(false);
  }

  async function handleLookup() {
    if (!isReady || !prefecture.trim() || !municipality.trim()) return;
    const request = ++lookupRequest.current;
    setIsLookingUp(true);
    setMatchedRegion(null);
    setLookupError(null);
    try {
      const region = await findRegion(prefecture, municipality);
      if (request !== lookupRequest.current) return;
      if (region) setMatchedRegion(region);
      else setLookupError('入力された都道府県，市区町村の組み合わせは見つかりませんでした．名称を確認してください．');
    } catch (cause) {
      if (request === lookupRequest.current) setLookupError(cause instanceof RegionSettingsError ? cause.message : '市区町村を確認できませんでした。');
    } finally {
      if (request === lookupRequest.current) setIsLookingUp(false);
    }
  }

  async function handleSave() {
    if (isSavingRef.current || !session || !matchedRegion) return;
    isSavingRef.current = true; setIsSaving(true); setSaveMessage(null);
    try {
      await saveRegion(session.user.id, matchedRegion.id);
      setSavedRegion(matchedRegion);
      setSaveMessage('地域設定を保存しました。');
    } catch (cause) {
      setSaveMessage(cause instanceof RegionSettingsError ? cause.message : '地域設定を保存できませんでした。');
    } finally { isSavingRef.current = false; setIsSaving(false); }
  }

  return <ScreenLayout title="地域設定">
    <Text className="text-center text-base text-text-primary">都道府県と市区町村を入力して、屋外の気象情報を確認できます。</Text>
    {isAuthLoading || (session && !isReady) ? <Text className="text-base text-text-secondary">保存済みの地域を読み込み中...</Text> : null}
    {!isAuthLoading && !session ? <Text accessibilityRole="alert" className="text-base text-text-primary">地域設定にはログインが必要です。</Text> : null}
    {isReady && loadError ? <Text accessibilityRole="alert" className="rounded-xl bg-danger-light p-3 text-base text-text-primary">{loadError}</Text> : null}
    {isReady ? <>
      <Text className="text-base font-medium text-text-primary">都道府県</Text>
      <TextInput accessibilityLabel="都道府県" value={prefecture} onChangeText={changePrefecture} placeholder="例：東京都" autoCorrect={false} maxLength={30} className="min-h-14 rounded-xl border border-border bg-surface px-4 text-base text-text-primary" />
      <Text className="text-base font-medium text-text-primary">市区町村</Text>
      <TextInput accessibilityLabel="市区町村" value={municipality} onChangeText={changeMunicipality} placeholder="例：千代田区" autoCorrect={false} maxLength={60} returnKeyType="search" onSubmitEditing={handleLookup} className="min-h-14 rounded-xl border border-border bg-surface px-4 text-base text-text-primary" />
      <Text className="text-sm text-text-secondary">政令指定都市は「札幌市中央区」のように区まで入力してください。</Text>
      <Pressable accessibilityRole="button" accessibilityState={{ disabled: !prefecture.trim() || !municipality.trim() || isLookingUp, busy: isLookingUp }} disabled={!prefecture.trim() || !municipality.trim() || isLookingUp} onPress={handleLookup} className={!prefecture.trim() || !municipality.trim() || isLookingUp ? 'min-h-14 items-center justify-center rounded-xl bg-button-disabled px-4' : 'min-h-14 items-center justify-center rounded-xl bg-button-primary px-4 active:bg-button-primary-pressed'}>
        {isLookingUp ? <ActivityIndicator color={loadingColor} /> : <Text className={!prefecture.trim() || !municipality.trim() ? 'text-xl font-bold text-text-disabled' : 'text-xl font-bold text-text-on-primary'}>地域を確認する</Text>}
      </Pressable>
      {lookupError ? <Text accessibilityRole="alert" className="rounded-xl bg-danger-light p-3 text-base text-text-primary">{lookupError}</Text> : null}
      {matchedRegion ? <View className="gap-1 rounded-xl border border-border bg-surface p-4">
        <Text className="text-base font-medium text-text-primary">一致した地域：{matchedRegion.prefecture}{matchedRegion.municipality}</Text>
        <Text className="text-base text-text-primary">代表緯度：{matchedRegion.latitude}°</Text>
        <Text className="text-base text-text-primary">代表経度：{matchedRegion.longitude}°</Text>
      </View> : null}
      <Pressable accessibilityRole="button" accessibilityState={{ disabled: !matchedRegion || isSaving, busy: isSaving }} disabled={!matchedRegion || isSaving} onPress={handleSave} className={!matchedRegion || isSaving ? 'min-h-14 items-center justify-center rounded-xl bg-button-disabled px-4' : 'min-h-14 items-center justify-center rounded-xl bg-button-primary px-4 active:bg-button-primary-pressed'}>
        {isSaving ? <ActivityIndicator color={loadingColor} /> : <Text className={matchedRegion ? 'text-xl font-bold text-text-on-primary' : 'text-xl font-bold text-text-disabled'}>地域を保存する</Text>}
      </Pressable>
      {saveMessage ? <Text accessibilityRole="alert" className="text-base text-text-primary">{saveMessage}</Text> : null}
    </> : null}
    {isReady ? <View className="gap-3 rounded-xl border border-border bg-surface p-4">
      <Text className="text-lg font-semibold text-text-primary">設定済み地域と屋外の気象情報</Text>
      <Text className="text-base text-text-primary">地域：{savedRegion ? `${savedRegion.prefecture}${savedRegion.municipality}` : '未設定'}</Text>
      {isWeatherLoading ? <Text className="text-base text-text-secondary">気象情報を取得中...</Text> : null}
      {weatherError ? <Text accessibilityRole="alert" className="text-base text-text-primary">{weatherError}</Text> : null}
      <Text className="text-base text-text-primary">屋外の気温：{weather ? `${weather.temperatureCelsius} ℃` : '未取得'}</Text>
      <Text className="text-base text-text-primary">屋外の湿度：{weather ? `${weather.humidityPercent} %` : '未取得'}</Text>
      <Text className="text-sm text-text-secondary">気温・湿度は屋外の値です。室内の実測値ではありません。</Text>
    </View> : null}
    <ScreenLink href="/settings" label="設定へ戻る" dismissTo />
  </ScreenLayout>;
}
