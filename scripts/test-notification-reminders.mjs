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
  let rateLimited = false;
  let ambiguous = false;
  let handler;
  const client = {
    rpc: (name, args) => ({ abortSignal: async () => {
      if (name === 'queue_due_reminders') return { data: notices.length };
      if (name === 'claim_reminder_deliveries') return { data: batches.shift() };
      assert.equal(name, 'authorize_reminder_delivery');
      return { data: args.p_notification_id === '0' ? [] : [{ id: 'token', expo_push_token: 'ExpoPushToken[' + args.p_notification_id + ']' }] };
    } }),
    from: () => {
      const query = {
        update(value) { updates.push(value); return query; },
        eq() { return query; },
        select() { return query; },
        abortSignal() { return query; },
        maybeSingle: async () => ({ data: { id: 'notice' } }),
      };
      return query;
    },
  };
  vm.runInNewContext(outputText, {
    exports: {}, require: () => ({ createClient: () => client }),
    Deno: { serve: fn => { handler = fn; }, env: { get: () => 'fixture' } },
    Response, Request, AbortSignal, setTimeout: callback => setTimeout(callback, 0),
    fetch: async (_url, options) => {
      const batch = JSON.parse(options.body);
      messages.push(...batch);
      if (batch[0].to === 'ExpoPushToken[1]' && !rateLimited) {
        rateLimited = true;
        return Response.json({}, { status: 429 });
      }
      if (batch[0].to === 'ExpoPushToken[2]') {
        ambiguous = true;
        throw new Error('Unknown delivery result');
      }
      return Response.json({ data: [{ status: 'ok' }] });
    },
  });
  const response = await handler(new Request('https://example.invalid/reminders', {
    method: 'POST', headers: { 'X-Notification-Cron-Secret': 'fixture' },
  }));
  assert.equal(response.status, 200);
  assert.equal((await response.json()).sent, 19);
  assert.equal(batches.length, 0);
  assert.equal(messages.length, 21);
  assert.equal(updates.length, 20);
  assert.ok(messages.every(message => !message.title.includes('Private') && !message.body.includes('Private')));
  assert.ok(rateLimited && ambiguous);
  assert.equal(messages.filter(message => message.to === 'ExpoPushToken[1]').length, 2);
  assert.equal(messages.filter(message => message.to === 'ExpoPushToken[2]').length, 1);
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
  let failRelease = true;
  const modules = {
    'expo-constants': { __esModule: true, default: { easConfig: { projectId: 'test' } }, ExecutionEnvironment: { StoreClient: 'storeClient' } },
    'expo-device': { isDevice: true },
    'expo-crypto': { randomUUID: () => 'replacement-installation' },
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
          return { abortSignal: async () => name === 'retire_notification_installation' && failRelease
            ? { error: new Error('offline') } : { data: false } };
        },
      },
    },
    './notification-data': {
      waitForNotificationDelivery: async check => !await check(new AbortController().signal),
    },
  };
  const exports = {};
  vm.runInNewContext(pushDevice, {
    exports, require: name => modules[name], setTimeout: callback => setTimeout(callback, 0), clearTimeout, AbortController,
  });
  exports.setPushProfile('owner');
  assert.equal(await exports.registerPushDevice('owner'), 'error');
  assert.equal(tokenRequests, 1);
  assert.equal(await exports.removePushDevice('owner'), false);
  assert.equal(await exports.hasPendingPushRelease(), true);
  failRelease = false;
  exports.setPushProfile('other');
  assert.equal(await exports.registerPushDevice('other'), 'error');
  assert.equal(await exports.hasPendingPushRelease(), false);
  assert.equal(storage.get('sumica.push-installation'), 'replacement-installation');
  assert.equal(storage.get('sumica.push-installation-owner'), 'other');
  assert.deepEqual(calls, ['retire_notification_installation', 'retire_notification_installation']);
});
