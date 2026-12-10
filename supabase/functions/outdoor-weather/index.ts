import { createClient } from 'npm:@supabase/supabase-js@2';

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-retry-count',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const WEATHER_TIMEOUT_MS = 8000;
const CACHE_POLL_INTERVAL_MS = 500;
const CACHE_WAIT_MS = WEATHER_TIMEOUT_MS + 2000;

function json(body: unknown, status = 200): Response {
  return Response.json(body, { status, headers: { ...CORS, 'Cache-Control': 'no-store' } });
}

function positiveInt(name: string): number | null {
  const value = Deno.env.get(name);
  const number = Number(value);
  return value && Number.isSafeInteger(number) && number > 0 ? number : null;
}

type Claim = {
  status: 'cached' | 'claimed' | 'pending' | 'limited' | 'missing_region' | 'invalid';
  temperature?: number;
  humidity?: number;
  measured_at?: string;
  fetched_at?: string;
  lease_id?: string;
};

Deno.serve(async (request) => {
  if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS });
  if (request.method !== 'POST') return json({ error: 'method_not_allowed' }, 405);
  const auth = request.headers.get('Authorization');
  if (!auth?.startsWith('Bearer ')) return json({ error: 'unauthorized' }, 401);
  const supabaseUrl = Deno.env.get('SUPABASE_URL');
  const anonKey = Deno.env.get('SUPABASE_ANON_KEY');
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  const weatherKey = Deno.env.get('WEATHER_API_KEY');
  const ttl = positiveInt('WEATHER_CACHE_TTL_SECONDS');
  const globalLimit = positiveInt('WEATHER_GLOBAL_DAILY_LIMIT');
  const monthlyLimit = positiveInt('WEATHER_GLOBAL_MONTHLY_LIMIT');
  const userLimit = positiveInt('WEATHER_USER_HOURLY_LIMIT');
  if (!supabaseUrl || !anonKey) {
    return json({ error: 'configuration_missing' }, 503);
  }
  const userClient = createClient(supabaseUrl, anonKey, { auth: { persistSession: false } });
  const { data: { user }, error: authError } = await userClient.auth.getUser(auth.slice(7));
  if (authError || !user || user.is_anonymous) return json({ error: 'unauthorized' }, 401);
  if (!serviceKey || !weatherKey || !ttl || !globalLimit || !monthlyLimit || !userLimit) {
    return json({ error: 'configuration_missing' }, 503);
  }
  let payload: unknown;
  try { payload = await request.json(); } catch { return json({ error: 'invalid_request' }, 400); }
  const regionId = (payload as { region_id?: unknown })?.region_id;
  if (typeof regionId !== 'string' || !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(regionId)) {
    return json({ error: 'invalid_region_id' }, 400);
  }
  const admin = createClient(supabaseUrl, serviceKey, { auth: { persistSession: false } });
  const { data: region, error: regionError } = await admin.from('regions').select('latitude,longitude').eq('id', regionId).maybeSingle();
  if (regionError) return json({ error: 'database_failed' }, 503);
  if (!region) return json({ error: 'region_not_found' }, 404);

  for (let waited = 0; waited <= CACHE_WAIT_MS; waited += CACHE_POLL_INTERVAL_MS) {
    const { data, error } = await admin.rpc('claim_outdoor_weather', {
      p_region_id: regionId, p_user_id: user.id, p_ttl_seconds: ttl,
      p_global_daily_limit: globalLimit, p_global_monthly_limit: monthlyLimit,
      p_user_hourly_limit: userLimit,
    });
    if (error) return json({ error: 'cache_unavailable' }, 503);
    const claim = data as Claim;
    if (claim.status === 'cached') return json({
      temperatureCelsius: claim.temperature, humidityPercent: claim.humidity,
      measuredAt: claim.measured_at, fetchedAt: claim.fetched_at,
    });
    if (claim.status === 'limited') return json({ error: 'rate_limited' }, 429);
    if (claim.status === 'missing_region') return json({ error: 'region_not_found' }, 404);
    if (claim.status === 'pending') {
      if (waited === CACHE_WAIT_MS) break;
      await new Promise(resolve => setTimeout(resolve, CACHE_POLL_INTERVAL_MS));
      continue;
    }
    if (claim.status !== 'claimed' || !claim.lease_id) return json({ error: 'cache_unavailable' }, 503);
    const leaseId = claim.lease_id;
    let leaseCompleted = false;
    try {
      const url = new URL('https://api.weatherapi.com/v1/current.json');
      url.searchParams.set('key', weatherKey);
      url.searchParams.set('q', `${region.latitude},${region.longitude}`);
      url.searchParams.set('aqi', 'no');
      const upstream = await fetch(url, { signal: AbortSignal.timeout(WEATHER_TIMEOUT_MS) });
      if (!upstream.ok) return json({ error: 'weather_upstream_failed' }, 502);
      const body: unknown = await upstream.json();
      const current = (body as { current?: Record<string, unknown> })?.current;
      const temperature = current?.temp_c;
      const humidity = current?.humidity;
      const measuredAt = current?.last_updated_epoch;
      if (typeof temperature !== 'number' || !Number.isFinite(temperature) ||
          typeof humidity !== 'number' || !Number.isFinite(humidity) || humidity < 0 || humidity > 100 ||
          typeof measuredAt !== 'number' || !Number.isSafeInteger(measuredAt) || measuredAt <= 0) {
        return json({ error: 'weather_response_invalid' }, 502);
      }
      const { data: completed, error: completeError } = await admin.rpc('complete_outdoor_weather', {
        p_region_id: regionId, p_lease_id: leaseId, p_temperature: temperature,
        p_humidity: humidity, p_measured_at: new Date(measuredAt * 1000).toISOString(),
      });
      if (completeError || !completed) return json({ error: 'cache_unavailable' }, 503);
      leaseCompleted = true;
      return json({ temperatureCelsius: temperature, humidityPercent: humidity,
        measuredAt: new Date(measuredAt * 1000).toISOString(), fetchedAt: new Date().toISOString() });
    } catch {
      return json({ error: 'weather_network_failed' }, 502);
    } finally {
      // Failed requests retain their reserved quota. Release only this request's lease.
      if (!leaseCompleted) {
        try {
          await admin.rpc('release_outdoor_weather', { p_region_id: regionId, p_lease_id: leaseId })
            .abortSignal(AbortSignal.timeout(1000));
        } catch {
          // The lease expires automatically if cleanup fails.
        }
      }
    }
  }
  return json({ error: 'weather_busy' }, 503);
});
