import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import ts from 'typescript';

const source = readFileSync('supabase/functions/outdoor-weather/index.ts', 'utf8');
const result = ts.transpileModule(source, {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  reportDiagnostics: true,
});
assert.deepEqual(result.diagnostics, [], 'Edge Function must parse as TypeScript');

const regionId = '123e4567-e89b-42d3-a456-426614174000';
const baseEnv = {
  SUPABASE_URL: 'https://example.supabase.co', SUPABASE_ANON_KEY: 'anon',
  SUPABASE_SERVICE_ROLE_KEY: 'service', WEATHER_API_KEY: 'test-only',
  WEATHER_CACHE_TTL_SECONDS: '3600', WEATHER_GLOBAL_DAILY_LIMIT: '100',
  WEATHER_GLOBAL_MONTHLY_LIMIT: '1000', WEATHER_USER_HOURLY_LIMIT: '3',
};

async function run({ authorized = true, claims = [], weather = null, env = baseEnv } = {}) {
  let handler;
  let upstreamCalls = 0;
  let upstreamQuery = null;
  const rpcCalls = [];
  const admin = {
    from: () => ({ select: () => ({ eq: () => ({ maybeSingle: async () => ({
      data: { latitude: 35, longitude: 139 }, error: null,
    }) }) }) }),
    rpc: (name, args) => {
      rpcCalls.push({ name, args });
      if (name === 'release_outdoor_weather') return { abortSignal: async () => ({ error: null }) };
      if (name === 'claim_outdoor_weather') return { data: claims.shift(), error: null };
      return { data: true, error: null };
    },
  };
  const userClient = { auth: { getUser: async () => ({
    data: { user: authorized ? { id: 'user-id', is_anonymous: false } : null }, error: null,
  }) } };
  const context = {
    require: () => ({ createClient: (_url, key) => key === 'anon' ? userClient : admin }),
    exports: {}, Deno: { env: { get: name => env[name] }, serve: fn => { handler = fn; } },
    Response, Request, URL, AbortSignal, setTimeout: async fn => { fn(); },
    fetch: async url => { upstreamCalls++; upstreamQuery = url.searchParams.get('q'); return weather ?? { ok: false }; },
  };
  vm.runInNewContext(result.outputText, context);
  const request = new Request('https://example.supabase.co/functions/v1/outdoor-weather', {
    method: 'POST', headers: { Authorization: 'Bearer test-user-token' },
    body: JSON.stringify({ region_id: regionId }),
  });
  const response = await handler(request);
  return { response, body: await response.json(), upstreamCalls, upstreamQuery, rpcCalls };
}

let resultCase = await run({ authorized: false });
assert.equal(resultCase.response.status, 401);
assert.equal(resultCase.rpcCalls.length, 0);

resultCase = await run({ authorized: false, env: { ...baseEnv, WEATHER_API_KEY: '' } });
assert.equal(resultCase.response.status, 401);

resultCase = await run({ claims: [{ status: 'cached', temperature: 24, humidity: 65,
  measured_at: '2026-01-01T00:00:00Z', fetched_at: '2026-01-01T00:01:00Z' }] });
assert.equal(resultCase.response.status, 200);
assert.equal(resultCase.body.temperatureCelsius, 24);
assert.equal(resultCase.upstreamCalls, 0);

resultCase = await run({ claims: [
  ...Array.from({ length: 16 }, () => ({ status: 'pending' })),
  { status: 'cached', temperature: 24, humidity: 65 },
] });
assert.equal(resultCase.response.status, 200);
assert.equal(resultCase.upstreamCalls, 0);

resultCase = await run({ claims: [{ status: 'limited' }] });
assert.equal(resultCase.response.status, 429);
assert.equal(resultCase.upstreamCalls, 0);

resultCase = await run({ claims: [{ status: 'claimed', lease_id: regionId }], weather: {
  ok: true, json: async () => ({ current: { temp_c: 22.5, humidity: 72, last_updated_epoch: 1767225600 } }),
} });
assert.equal(resultCase.response.status, 200);
assert.equal(resultCase.upstreamCalls, 1);
assert.equal(resultCase.upstreamQuery, '35,139');
assert.ok(resultCase.rpcCalls.some(call => call.name === 'complete_outdoor_weather'));
assert.ok(!resultCase.rpcCalls.some(call => call.name === 'release_outdoor_weather'));

resultCase = await run({ claims: [{ status: 'claimed', lease_id: regionId }] });
assert.equal(resultCase.response.status, 502);
assert.ok(resultCase.rpcCalls.some(call => call.name === 'release_outdoor_weather'));

console.log('Edge Function mock checks passed: auth, cache, rate limit, success, upstream failure.');
