type CoordinateRequest = { latitude?: unknown; longitude?: unknown };

export async function POST(request: Request): Promise<Response> {
  let body: CoordinateRequest;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: 'invalid_request' }, { status: 400 });
  }

  const { latitude, longitude } = body ?? {};
  if (
    typeof latitude !== 'number' || typeof longitude !== 'number' ||
    !Number.isFinite(latitude) || !Number.isFinite(longitude) ||
    latitude < -90 || latitude > 90 || longitude < -180 || longitude > 180
  ) {
    return Response.json({ error: 'invalid_coordinates' }, { status: 400 });
  }

  const apiKey = process.env.WEATHER_API_KEY;
  if (!apiKey) {
    return Response.json({ error: 'weather_key_missing' }, { status: 503 });
  }

  const url = new URL('https://api.weatherapi.com/v1/current.json');
  url.searchParams.set('key', apiKey);
  url.searchParams.set('q', `${latitude},${longitude}`);
  url.searchParams.set('aqi', 'no');

  try {
    const response = await fetch(url);
    if (!response.ok) {
      return Response.json({ error: 'weather_upstream_failed' }, { status: 502 });
    }
    const data: unknown = await response.json();
    if (typeof data !== 'object' || data === null || !('current' in data)) {
      return Response.json({ error: 'weather_response_invalid' }, { status: 502 });
    }
    const current = data.current;
    if (
      typeof current !== 'object' || current === null ||
      !('temp_c' in current) || !('humidity' in current) ||
      typeof current.temp_c !== 'number' || typeof current.humidity !== 'number' ||
      !Number.isFinite(current.temp_c) || !Number.isFinite(current.humidity) ||
      current.humidity < 0 || current.humidity > 100
    ) {
      return Response.json({ error: 'weather_response_invalid' }, { status: 502 });
    }
    return Response.json(
      { temperatureCelsius: current.temp_c, humidityPercent: current.humidity },
      { headers: { 'Cache-Control': 'no-store' } },
    );
  } catch {
    return Response.json({ error: 'weather_network_failed' }, { status: 502 });
  }
}
