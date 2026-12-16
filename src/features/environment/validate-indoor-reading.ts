function parseDecimal(value: string): number | null {
  const normalized = value.trim().replace(',', '.');
  if (!/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)$/.test(normalized)) return null;
  const number = Number(normalized);
  return Number.isFinite(number) ? number : null;
}

export function validateIndoorReading(temperatureText: string, humidityText: string):
  | { ok: true; temperature: number | null; humidity: number | null }
  | { ok: false; error: string } {
  const hasTemperature = !!temperatureText.trim();
  const hasHumidity = !!humidityText.trim();
  if (!hasTemperature && !hasHumidity) return { ok: false, error: '室内温度か室内湿度のどちらかを入力してください。' };

  const temperature = hasTemperature ? parseDecimal(temperatureText) : null;
  if (hasTemperature && (temperature === null || temperature < -50 || temperature > 100)) {
    return { ok: false, error: '室内温度は-50～100℃で入力してください。' };
  }
  const humidity = hasHumidity ? parseDecimal(humidityText) : null;
  if (hasHumidity && (humidity === null || humidity < 0 || humidity > 100)) {
    return { ok: false, error: '室内湿度は0～100%で入力してください。' };
  }
  return { ok: true, temperature, humidity };
}
