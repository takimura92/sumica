import { FunctionsHttpError } from '@supabase/supabase-js';

import { supabase } from '../../lib/supabase';
import type { OutdoorWeather } from './types';

export class WeatherLookupError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'WeatherLookupError';
  }
}

export async function getOutdoorWeather(regionId: string): Promise<OutdoorWeather> {
  if (!supabase) throw new WeatherLookupError('Supabaseの設定を確認してください。');
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 15000);
  let result;
  try {
    result = await supabase.functions.invoke('outdoor-weather', {
      body: { region_id: regionId }, signal: controller.signal,
    });
  } finally {
    clearTimeout(timeout);
  }
  const { data, error } = result;
  if (error) {
    if (error instanceof FunctionsHttpError) {
      const status = error.context.status;
      if (status === 429) throw new WeatherLookupError('気象情報の利用回数が上限に達しました。時間をおいて再試行してください。');
      if (status === 401) throw new WeatherLookupError('ログインし直してから再試行してください。');
    }
    throw new WeatherLookupError('気象情報を取得できませんでした。時間をおいて再試行してください。');
  }
  if (
    !data || typeof data.temperatureCelsius !== 'number' || !Number.isFinite(data.temperatureCelsius) ||
    typeof data.humidityPercent !== 'number' || !Number.isFinite(data.humidityPercent) ||
    data.humidityPercent < 0 || data.humidityPercent > 100 ||
    typeof data.measuredAt !== 'string' || typeof data.fetchedAt !== 'string'
  ) throw new WeatherLookupError('気象情報の応答形式が正しくありません。');
  return data as OutdoorWeather;
}
