import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';
import ts from 'typescript';

const { outputText, diagnostics } = ts.transpileModule(
  readFileSync('supabase/functions/notification-reminders/index.ts', 'utf8'),
  { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 }, reportDiagnostics: true },
);
assert.deepEqual(diagnostics, []);

test('reminder dispatch drains multiple claim batches and only sends authorized generic messages', async () => {
  const notices = Array.from({ length: 21 }, (_, index) => ({
    notification_id: String(index), profile_id: 'owner', cleaning_target_id: 'target',
    title: 'Private room name', body: 'Private cleaning target',
  }));
  const batches = [notices.slice(0, 20), notices.slice(20), []];
  const messages = [];
  const updates = [];
  let handler;
  const client = {
    rpc: async (name, args) => {
      if (name === 'queue_due_reminders') return { data: notices.length };
      if (name === 'claim_reminder_deliveries') return { data: batches.shift() };
      assert.equal(name, 'authorize_reminder_delivery');
      return { data: args.p_notification_id === '0' ? [] : [{ id: 'token', expo_push_token: 'ExpoPushToken[fixture]' }] };
    },
    from: () => {
      const query = {
        update(value) { updates.push(value); return query; },
        eq() { return query; },
        select() { return query; },
        maybeSingle: async () => ({ data: { id: 'notice' } }),
      };
      return query;
    },
  };
  vm.runInNewContext(outputText, {
    exports: {}, require: () => ({ createClient: () => client }),
    Deno: { serve: fn => { handler = fn; }, env: { get: () => 'fixture' } },
    Response, Request, AbortSignal,
    fetch: async (_url, options) => {
      messages.push(...JSON.parse(options.body));
      return Response.json({ data: [{ status: 'ok' }] });
    },
  });
  const response = await handler(new Request('https://example.invalid/reminders', {
    method: 'POST', headers: { 'X-Notification-Cron-Secret': 'fixture' },
  }));
  assert.equal(response.status, 200);
  assert.equal((await response.json()).sent, 20);
  assert.equal(batches.length, 0);
  assert.equal(messages.length, 20);
  assert.equal(updates.length, 20);
  assert.ok(messages.every(message => !message.title.includes('Private') && !message.body.includes('Private')));
});

test('a stalled Expo token request releases the queue for device logout', async () => {
  const { outputText: pushDevice } = ts.transpileModule(
    readFileSync('src/features/notifications/push-device.ts', 'utf8'),
    { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } },
  );
  const storage = new Map([
    ['sumica.push-installation', 'installation'],
    ['sumica.push-installation-owner', 'owner'],
  ]);
  const calls = [];
  let tokenRequests = 0;
  const modules = {
    'expo-constants': { __esModule: true, default: { easConfig: { projectId: 'test' } }, ExecutionEnvironment: { StoreClient: 'storeClient' } },
    'expo-device': { isDevice: true },
    'expo-crypto': { randomUUID: () => 'installation' },
    'expo-secure-store': {
      getItemAsync: async key => storage.get(key) ?? null,
      setItemAsync: async (key, value) => storage.set(key, value),
      deleteItemAsync: async key => storage.delete(key),
    },
    'react-native': { Platform: { OS: 'ios' } },
    'expo-notifications': {
      getPermissionsAsync: async () => ({ granted: true }),
      getExpoPushTokenAsync: () => {
        tokenRequests++;
        return new Promise(() => {});
      },
    },
    '../../lib/supabase': {
      supabase: {
        rpc(name) {
          calls.push(name);
          return name === 'notification_device_delivery_pending'
            ? { abortSignal: async () => ({ data: false }) } : Promise.resolve({});
        },
      },
    },
    './notification-data': {
      waitForNotificationDelivery: async check => !await check(new AbortController().signal),
    },
  };
  const exports = {};
  vm.runInNewContext(pushDevice, {
    exports, require: name => modules[name], setTimeout: callback => setTimeout(callback, 0), clearTimeout,
  });
  exports.setPushProfile('owner');
  assert.equal(await exports.registerPushDevice('owner'), 'error');
  assert.equal(tokenRequests, 1);
  await exports.removePushDevice('owner');
  assert.deepEqual(calls, ['release_notification_device', 'notification_device_delivery_pending']);
});
