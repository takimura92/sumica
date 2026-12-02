import { useRef, useState } from 'react';
import { ActivityIndicator, Pressable, Text, TextInput, View } from 'react-native';
import { useCSSVariable } from 'uniwind';

import { ScreenLayout } from '../../../components/ScreenLayout';
import { ScreenLink } from '../../../components/ScreenLink';
import { geocodeRegion, RegionLookupError } from '../geocode-region';
import { getOutdoorWeather, WeatherLookupError } from '../get-outdoor-weather';
import type { OutdoorWeather, RegionCoordinates } from '../types';

export function RegionSettingsScreen() {
  const loadingColor = useCSSVariable('--color-text-disabled');
  const [prefecture, setPrefecture] = useState('');
  const [city, setCity] = useState('');
  const [region, setRegion] = useState<RegionCoordinates | null>(null);
  const [weather, setWeather] = useState<OutdoorWeather | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const requestId = useRef(0);
  const isRequestInFlight = useRef(false);

  function updateInput(update: (value: string) => void, value: string) {
    requestId.current += 1;
    update(value);
    setRegion(null);
    setWeather(null);
    setError(null);
  }

  async function handleLookup() {
    if (isRequestInFlight.current) return;
    if (!prefecture.trim() || !city.trim()) {
      setError('都道府県と市区町村の両方を入力してください。');
      return;
    }

    isRequestInFlight.current = true;
    const currentRequestId = ++requestId.current;
    setIsLoading(true);
    setRegion(null);
    setWeather(null);
    setError(null);

    try {
      const nextRegion = await geocodeRegion(prefecture, city);
      if (requestId.current !== currentRequestId) return;
      setRegion(nextRegion);

      const nextWeather = await getOutdoorWeather(nextRegion);
      if (requestId.current !== currentRequestId) return;
      setWeather(nextWeather);
    } catch (cause) {
      if (requestId.current !== currentRequestId) return;
      if (cause instanceof RegionLookupError || cause instanceof WeatherLookupError) {
        setError(cause.message);
      } else {
        setError('情報の取得に失敗しました。通信環境を確認して再試行してください。');
      }
    } finally {
      isRequestInFlight.current = false;
      setIsLoading(false);
    }
  }

  return (
    <ScreenLayout title="地域設定">
      <Text className="text-center text-base text-text-primary">
        都道府県と市区町村を入力して、地域の座標と屋外の気象情報を確認できます。
      </Text>

      <View className="gap-2">
        <Text className="text-base font-medium text-text-primary">都道府県</Text>
        <TextInput
          accessibilityLabel="都道府県"
          className="min-h-12 rounded-xl border border-border bg-surface px-4 text-base text-text-primary"
          placeholder="例：大阪府"
          value={prefecture}
          onChangeText={(value) => updateInput(setPrefecture, value)}
          autoCorrect={false}
        />
      </View>
      <View className="gap-2">
        <Text className="text-base font-medium text-text-primary">市区町村</Text>
        <TextInput
          accessibilityLabel="市区町村"
          className="min-h-12 rounded-xl border border-border bg-surface px-4 text-base text-text-primary"
          placeholder="例：茨木市"
          value={city}
          onChangeText={(value) => updateInput(setCity, value)}
          autoCorrect={false}
        />
      </View>

      <Pressable
        accessibilityRole="button"
        accessibilityState={{ disabled: isLoading, busy: isLoading }}
        disabled={isLoading}
        onPress={handleLookup}
        className={isLoading
          ? 'min-h-14 items-center justify-center rounded-xl bg-button-disabled px-4'
          : 'min-h-14 items-center justify-center rounded-xl bg-button-primary px-4 active:bg-button-primary-pressed'}
      >
        {isLoading ? (
          <View className="flex-row items-center gap-2">
            <ActivityIndicator color={loadingColor} />
            <Text className="text-base font-medium text-text-disabled">取得中...</Text>
          </View>
        ) : (
          <Text className="text-2xl font-bold text-text-on-primary">地域情報を取得する</Text>
        )}
      </Pressable>

      {error && (
        <Text accessibilityRole="alert" className="rounded-xl bg-danger-light p-3 text-base text-text-primary">
          {error}
        </Text>
      )}

      <View className="gap-3 rounded-xl border border-border bg-surface p-4">
        <Text className="text-lg font-semibold text-text-primary">取得結果</Text>
        <Text className="text-base text-text-primary">緯度：{region ? region.latitude.toFixed(6) : '未取得'}</Text>
        <Text className="text-base text-text-primary">経度：{region ? region.longitude.toFixed(6) : '未取得'}</Text>
        <Text className="text-base text-text-primary">屋外の気温：{weather ? `${weather.temperatureCelsius} ℃` : '未取得'}</Text>
        <Text className="text-base text-text-primary">屋外の湿度：{weather ? `${weather.humidityPercent} %` : '未取得'}</Text>
        <Text className="text-sm text-text-secondary">気温・湿度は屋外の値です。室内の実測値ではありません。</Text>
      </View>

      <ScreenLink href="/settings" label="設定へ戻る" dismissTo />
    </ScreenLayout>
  );
}
