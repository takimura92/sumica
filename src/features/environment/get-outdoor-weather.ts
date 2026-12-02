import type { OutdoorWeather, RegionCoordinates } from './types';

export class WeatherLookupError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'WeatherLookupError';
  }
}

export async function getOutdoorWeather(region: RegionCoordinates): Promise<OutdoorWeather> {
  let response: Response;
  try {
    response = await fetch('/api/outdoor-weather', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ latitude: region.latitude, longitude: region.longitude }),
    });
  } catch {
    throw new WeatherLookupError('気象情報に接続できませんでした。通信環境とサーバー接続を確認してください。');
  }

  const contentType = response.headers.get('content-type') ?? '';
  if (!contentType.toLowerCase().includes('application/json')) {
    throw new WeatherLookupError(
      '気象情報のAPIがJSONを返していません。Expoサーバーを再起動し、APIルートへの接続を確認してください。',
    );
  }

  if (response.status === 503) {
    throw new WeatherLookupError('WeatherAPIのキーがサーバーに設定されていません。');
  }
  if (response.status === 502) {
    throw new WeatherLookupError('屋外の気象情報を取得できませんでした。サーバーからWeatherAPIへの接続を確認してください。');
  }
  if (!response.ok) {
    throw new WeatherLookupError('屋外の気象情報を取得できませんでした。時間をおいて再試行してください。');
  }
  let data: unknown;
  try {
    data = await response.json();
  } catch {
    throw new WeatherLookupError('気象情報の応答を読み取れませんでした。再試行してください。');
  }
  if (
    typeof data !== 'object' || data === null ||
    !('temperatureCelsius' in data) || !('humidityPercent' in data) ||
    typeof data.temperatureCelsius !== 'number' ||
    typeof data.humidityPercent !== 'number' ||
    !Number.isFinite(data.temperatureCelsius) ||
    !Number.isFinite(data.humidityPercent) ||
    data.humidityPercent < 0 || data.humidityPercent > 100
  ) {
    throw new WeatherLookupError('気象情報の応答形式が正しくありません。再試行してください。');
  }
  return { temperatureCelsius: data.temperatureCelsius, humidityPercent: data.humidityPercent };
}
