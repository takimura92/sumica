import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, Text, TextInput, View } from 'react-native';
import { useCSSVariable } from 'uniwind';

import { ScreenLayout } from '../../../components/ScreenLayout';
import { ScreenLink } from '../../../components/ScreenLink';
import { useAuth } from '../../auth/AuthProvider';
import { getOutdoorWeather, WeatherLookupError } from '../get-outdoor-weather';
import { findRegions, getRegion, getSavedRegionId, RegionSettingsError, saveRegion } from '../regions';
import type { OutdoorWeather, Region } from '../types';

// The current municipality master has one pair with the same prefecture and name.
const HOMONYMOUS_REGION_NAMES: Readonly<Partial<Record<string, string>>> = {
  '01403': '古宇郡泊村（後志）',
  '01696': '国後郡泊村（国後島）',
};

function regionDisplayName(region: Region): string {
  return HOMONYMOUS_REGION_NAMES[region.municipality_code] ?? region.municipality;
}

export function RegionSettingsScreen() {
  const { session, isLoading: isAuthLoading } = useAuth();
  const userId = session?.user.id;
  const loadingColor = useCSSVariable('--color-text-disabled');
  const placeholderColor = useCSSVariable('--color-text-secondary');
  const [prefecture, setPrefecture] = useState('');
  const [municipality, setMunicipality] = useState('');
  const [matchedRegion, setMatchedRegion] = useState<Region | null>(null);
  const [regionCandidates, setRegionCandidates] = useState<Region[]>([]);
  const [savedRegion, setSavedRegion] = useState<Region | null>(null);
  const [weather, setWeather] = useState<OutdoorWeather | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [lookupError, setLookupError] = useState<string | null>(null);
  const [saveMessage, setSaveMessage] = useState<string | null>(null);
  const [weatherError, setWeatherError] = useState<string | null>(null);
  const [weatherRetryCount, setWeatherRetryCount] = useState(0);
  const [isLoading, setIsLoading] = useState(true);
  const [loadedUserId, setLoadedUserId] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [isLookingUp, setIsLookingUp] = useState(false);
  const [isWeatherLoading, setIsWeatherLoading] = useState(false);
  const isSavingRef = useRef(false);
  const weatherRequest = useRef(0);
  const lookupRequest = useRef(0);
  const sessionGeneration = useRef(0);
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
      setRegionCandidates([]);
      setSavedRegion(null);
      setWeather(null);
      setWeatherError(null);
      setIsWeatherLoading(false);
      setLoadError(null);
      setLookupError(null);
      setIsLookingUp(false);
      setSaveMessage(null);
      try {
        const savedId = await getSavedRegionId(userId);
        const saved = savedId ? await getRegion(savedId) : null;
        if (!active) return;
        setSavedRegion(saved);
        if (savedId && !saved) setLoadError('保存済みの市区町村がマスターに見つかりません。');
      } catch (cause) {
        if (active) setLoadError(cause instanceof RegionSettingsError ? cause.message : '地域を読み込めませんでした。');
      } finally { if (active) { setLoadedUserId(userId); setIsLoading(false); } }
    })();
    return () => {
      active = false;
      sessionGeneration.current += 1;
      weatherRequest.current += 1;
      lookupRequest.current += 1;
    };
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
  }, [savedRegionId, weatherRetryCount]);

  const isReady = !!session && !isLoading && loadedUserId === userId;
  const canSave = !!matchedRegion && matchedRegion.id !== savedRegionId && !isSaving;

  function changePrefecture(value: string) {
    lookupRequest.current += 1;
    setPrefecture(value);
    setMatchedRegion(null);
    setRegionCandidates([]);
    setLookupError(null);
    setSaveMessage(null);
    setIsLookingUp(false);
  }

  function changeMunicipality(value: string) {
    lookupRequest.current += 1;
    setMunicipality(value);
    setMatchedRegion(null);
    setRegionCandidates([]);
    setLookupError(null);
    setSaveMessage(null);
    setIsLookingUp(false);
  }

  async function handleLookup() {
    if (!isReady || isSaving || isLookingUp || matchedRegion || regionCandidates.length || !prefecture.trim() || !municipality.trim()) return;
    const request = ++lookupRequest.current;
    setIsLookingUp(true);
    setMatchedRegion(null);
    setLookupError(null);
    try {
      const regions = await findRegions(prefecture, municipality);
      if (request !== lookupRequest.current) return;
      if (regions.length === 1) setMatchedRegion(regions[0]);
      else if (regions.length > 1) setRegionCandidates(regions);
      else setLookupError('その都道府県に該当する市区町村が見つかりません。入力した地域名を確認してください。');
    } catch (cause) {
      if (request === lookupRequest.current) setLookupError(cause instanceof RegionSettingsError ? cause.message : '市区町村を確認できませんでした。');
    } finally {
      if (request === lookupRequest.current) setIsLookingUp(false);
    }
  }

  async function handleSave() {
    if (isSavingRef.current || !canSave || !session || !matchedRegion) return;
    const generation = sessionGeneration.current;
    isSavingRef.current = true; setIsSaving(true); setSaveMessage(null);
    try {
      await saveRegion(session.user.id, matchedRegion.id);
      if (generation !== sessionGeneration.current) return;
      setSavedRegion(matchedRegion);
      setLoadError(null);
      setSaveMessage('地域設定を保存しました。');
    } catch (cause) {
      if (generation === sessionGeneration.current) {
        setSaveMessage(cause instanceof RegionSettingsError ? cause.message : '地域設定を保存できませんでした。');
      }
    } finally { isSavingRef.current = false; setIsSaving(false); }
  }

  return <ScreenLayout title="地域設定">
    <Text className="text-center text-base text-text-primary">都道府県と市区町村を入力して、屋外の気象情報を確認できます。</Text>
    {isAuthLoading || (session && !isReady) ? <Text className="text-base text-text-secondary">保存済みの地域を読み込み中...</Text> : null}
    {!isAuthLoading && !session ? <Text accessibilityRole="alert" className="text-base text-text-primary">地域設定にはログインが必要です。</Text> : null}
    {isReady && loadError ? <Text accessibilityRole="alert" className="rounded-xl bg-danger-light p-3 text-base text-text-primary">{loadError}</Text> : null}
    {isReady ? <>
      <Text className="text-base font-medium text-text-primary">都道府県</Text>
      <TextInput accessibilityLabel="都道府県" value={prefecture} onChangeText={changePrefecture} onBlur={handleLookup} placeholder="例：北海道" placeholderTextColor={placeholderColor} autoComplete="off" autoCorrect={false} editable={!isSaving} maxLength={30} className="min-h-14 rounded-xl border border-border bg-surface px-4 text-base text-text-primary" />
      <Text className="text-base font-medium text-text-primary">市区町村</Text>
      <TextInput accessibilityLabel="市区町村" value={municipality} onChangeText={changeMunicipality} onBlur={handleLookup} placeholder="例：札幌市中央区" placeholderTextColor={placeholderColor} autoComplete="off" autoCorrect={false} editable={!isSaving} maxLength={60} returnKeyType="done" className="min-h-14 rounded-xl border border-border bg-surface px-4 text-base text-text-primary" />
      {isLookingUp ? <Text accessibilityLiveRegion="polite" className="text-sm text-text-secondary">入力した地域を確認中...</Text> : null}
      {lookupError ? <Text accessibilityRole="alert" className="rounded-xl bg-danger-light p-3 text-base text-text-primary">{lookupError}</Text> : null}
      {regionCandidates.length > 0 ? <View accessibilityRole="radiogroup" className="gap-2">
        <Text className="text-base text-text-primary">同名の地域が複数あります。該当する地域を選んでください。</Text>
        {regionCandidates.map(region => (
          <Pressable
            key={region.id}
            accessibilityRole="radio"
            accessibilityState={{ checked: matchedRegion?.id === region.id, disabled: isSaving }}
            disabled={isSaving}
            onPress={() => {
              setMatchedRegion(region);
              setSaveMessage(null);
            }}
            className={matchedRegion?.id === region.id ? 'min-h-12 justify-center rounded-xl border border-primary bg-surface px-4' : 'min-h-12 justify-center rounded-xl border border-border bg-surface px-4'}
          >
            <Text className="text-base text-text-primary">
              {HOMONYMOUS_REGION_NAMES[region.municipality_code] ?? `${region.municipality}（${region.municipality_code}）`}
            </Text>
          </Pressable>
        ))}
      </View> : null}
      {matchedRegion && matchedRegion.id === savedRegionId && !saveMessage ? <Text className="text-sm text-text-secondary">この地域は設定済みです。</Text> : null}
      <Pressable accessibilityRole="button" accessibilityLabel="天気の取得先に設定する" accessibilityState={{ disabled: !canSave, busy: isSaving }} disabled={!canSave} onPress={handleSave} className={!canSave ? 'min-h-14 items-center justify-center rounded-xl bg-button-disabled px-4' : 'min-h-14 items-center justify-center rounded-xl bg-button-primary px-4 active:bg-button-primary-pressed'}>
        {isSaving ? <ActivityIndicator color={loadingColor} /> : <Text className={canSave ? 'text-xl font-bold text-text-on-primary' : 'text-xl font-bold text-text-disabled'}>天気の取得先に設定する</Text>}
      </Pressable>
      {saveMessage ? <Text accessibilityRole="alert" className="text-base text-text-primary">{saveMessage}</Text> : null}
    </> : null}
    {isReady ? <View className="gap-3 rounded-xl border border-border bg-surface p-4">
      <Text className="text-lg font-semibold text-text-primary">設定済み地域と屋外の気象情報</Text>
      <Text className="text-base text-text-primary">地域：{savedRegion ? `${savedRegion.prefecture}${regionDisplayName(savedRegion)}` : '未設定'}</Text>
      {isWeatherLoading ? <Text className="text-base text-text-secondary">気象情報を取得中...</Text> : null}
      {savedRegionId && weatherError && !isWeatherLoading ? <>
        <Text accessibilityRole="alert" className="text-base text-text-primary">{weatherError}</Text>
        <Pressable
          accessibilityRole="button"
          onPress={() => {
            setWeatherError(null);
            setIsWeatherLoading(true);
            setWeatherRetryCount(count => count + 1);
          }}
          className="min-h-12 items-center justify-center rounded-xl bg-button-primary px-4 active:bg-button-primary-pressed"
        >
          <Text className="text-base font-bold text-text-on-primary">天気を再取得する</Text>
        </Pressable>
      </> : null}
      <Text className="text-base text-text-primary">屋外の気温：{weather ? `${weather.temperatureCelsius} ℃` : '未取得'}</Text>
      <Text className="text-base text-text-primary">屋外の湿度：{weather ? `${weather.humidityPercent} %` : '未取得'}</Text>
    </View> : null}
    <ScreenLink href="/settings" label="設定へ戻る" dismissTo />
  </ScreenLayout>;
}
