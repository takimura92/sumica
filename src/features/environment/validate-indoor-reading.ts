function parseDecimal(value: string): number | null {
  const normalized = value.trim().replace(',', '.');
  if (!/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)$/.test(normalized)) return null;
  const number = Number(normalized);
  return Number.isFinite(number) ? number : null;
}

export function validateIndoorReading(temperatureText: string, humidityText: string):
  | { ok: true; temperature: number; humidity: number }
  | { ok: false; error: string } {
  if (!temperatureText.trim()) return { ok: false, error: '室内温度を入力してください。' };
  if (!humidityText.trim()) return { ok: false, error: '室内湿度を入力してください。' };
  const temperature = parseDecimal(temperatureText);
  if (temperature === null) return { ok: false, error: '室内温度は有限の数値で入力してください。' };
  const humidity = parseDecimal(humidityText);
  if (humidity === null) return { ok: false, error: '室内湿度は有限の数値で入力してください。' };
  if (humidity < 0 || humidity > 100) return { ok: false, error: '室内湿度は0～100%で入力してください。' };
  return { ok: true, temperature, humidity };
}
