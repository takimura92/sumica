import Constants, { ExecutionEnvironment } from 'expo-constants';
import * as Crypto from 'expo-crypto';
import * as Device from 'expo-device';
import type { DevicePushToken } from 'expo-notifications';
import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

import { supabase } from '../../lib/supabase';
import { waitForNotificationDelivery } from './notification-data';

export type PushDeviceStatus = 'idle' | 'registered' | 'permission_required' | 'permission_blocked' | 'unsupported' | 'configuration_missing' | 'error';

const TOKEN_KEY_PREFIX = 'sumica.push.';
const INSTALLATION_KEY = 'sumica.push-installation';
const INSTALLATION_OWNER_KEY = 'sumica.push-installation-owner';
const PENDING_RELEASE_KEY = 'sumica.push-pending-release';
type PendingRelease = { installation: string; ownerId: string };
let pendingRelease: PendingRelease | null = null;
let activeProfile: string | null = null;
let queue: Promise<unknown> = Promise.resolve();

export function canUsePushNotifications() {
  return (Platform.OS === 'android' || Platform.OS === 'ios')
    && Device.isDevice && Constants.executionEnvironment !== ExecutionEnvironment.StoreClient;
}

export function setPushProfile(profileId: string | null) {
  activeProfile = profileId;
}

function runSerially<T>(action: () => Promise<T>): Promise<T> {
  const result = queue.then(action, action);
  queue = result.catch(() => undefined);
  return result;
}

async function withDeviceRequestTimeout<T>(action: (signal: AbortSignal) => PromiseLike<T>): Promise<T> {
  const controller = new AbortController();
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      Promise.resolve(action(controller.signal)),
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => {
          controller.abort();
          reject(new Error('Device request timed out'));
        }, 10_000);
      }),
    ]);
  } finally {
    if (timer !== undefined) clearTimeout(timer);
  }
}

export async function hasPendingPushRelease() {
  if (Platform.OS === 'web') return false;
  return !!pendingRelease || !!await SecureStore.getItemAsync(PENDING_RELEASE_KEY);
}

async function loadPendingRelease(): Promise<PendingRelease | null> {
  if (pendingRelease) return pendingRelease;
  const stored = await SecureStore.getItemAsync(PENDING_RELEASE_KEY);
  return stored ? JSON.parse(stored) as PendingRelease : null;
}

async function savePendingRelease(release: PendingRelease) {
  pendingRelease = release;
  await SecureStore.setItemAsync(PENDING_RELEASE_KEY, JSON.stringify(release));
}

async function retirePendingRelease(profileId: string, release: PendingRelease) {
  if (!supabase) throw new Error('Supabase is not configured.');
  const client = supabase;
  const key = TOKEN_KEY_PREFIX + release.ownerId;
  const token = await SecureStore.getItemAsync(key);
  const { error } = await withDeviceRequestTimeout(signal => client.rpc('retire_notification_installation', {
    p_expected_owner: profileId, p_installation: release.installation,
    p_legacy_token: release.ownerId === profileId ? token : null,
  }).abortSignal(signal));
  if (error) throw error;
  await SecureStore.deleteItemAsync(key);
  if (await SecureStore.getItemAsync(INSTALLATION_KEY) === release.installation) {
    await SecureStore.deleteItemAsync(INSTALLATION_KEY);
    await SecureStore.deleteItemAsync(INSTALLATION_OWNER_KEY);
  }
  await SecureStore.deleteItemAsync(PENDING_RELEASE_KEY);
  pendingRelease = null;
}

async function unregisterStoredToken(profileId: string) {
  if (Platform.OS === 'web') return;
  const key = TOKEN_KEY_PREFIX + profileId;
  const token = await SecureStore.getItemAsync(key);
  const storedInstallation = await SecureStore.getItemAsync(INSTALLATION_KEY);
  if (!token && !storedInstallation) return;
  const installation = await getInstallation();
  if (!supabase) throw new Error('Supabase is not configured.');
  const client = supabase;
  const { error } = await withDeviceRequestTimeout(signal => client.rpc('release_notification_device', {
    p_expected_owner: profileId, p_installation: installation, p_legacy_token: token,
  }).abortSignal(signal));
  if (error) throw error;
  const confirmed = await waitForNotificationDelivery(async signal => {
    const { data, error: pendingError } = await client.rpc('notification_device_delivery_pending', {
      p_expected_owner: profileId, p_installation: installation,
    }).abortSignal(signal);
    if (pendingError) throw pendingError;
    return data === true;
  });
  if (!confirmed) throw new Error('Device delivery is still being confirmed');
  await SecureStore.deleteItemAsync(key);
}

async function getInstallation() {
  const existing = await SecureStore.getItemAsync(INSTALLATION_KEY);
  if (existing) return existing;
  const installation = Crypto.randomUUID();
  await SecureStore.setItemAsync(INSTALLATION_KEY, installation);
  return installation;
}

// A slow Expo network call must not keep the serialized registration queue occupied.
async function getExpoToken(notifications: typeof import('expo-notifications'), projectId: string, devicePushToken?: DevicePushToken) {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    const result = await Promise.race([
      notifications.getExpoPushTokenAsync({ projectId, devicePushToken }),
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(new Error('Push token request timed out')), 10_000);
      }),
    ]);
    return result.data;
  } finally {
    if (timer !== undefined) clearTimeout(timer);
  }
}

export function registerPushDevice(profileId: string, requestPermission = false, devicePushToken?: DevicePushToken): Promise<PushDeviceStatus> {
  return runSerially(async () => {
    if (activeProfile !== profileId) return 'idle';
    if (!canUsePushNotifications()) return 'unsupported';
    try {
      if (!supabase) return 'configuration_missing';
      const client = supabase;
      const release = await loadPendingRelease();
      if (release) await retirePendingRelease(profileId, release);
      if (activeProfile !== profileId) return 'idle';
      let installation = await getInstallation();
      const previousOwner = await SecureStore.getItemAsync(INSTALLATION_OWNER_KEY);
      if (activeProfile !== profileId) return 'idle';
      if (previousOwner !== profileId) {
        if (previousOwner) {
          const previous = { installation, ownerId: previousOwner };
          await savePendingRelease(previous);
          await retirePendingRelease(profileId, previous);
          installation = await getInstallation();
        } else if (await SecureStore.getItemAsync(TOKEN_KEY_PREFIX + profileId)) {
          // Upgrade a legacy token owned by the current account.
          await unregisterStoredToken(profileId);
        }
        if (activeProfile !== profileId) return 'idle';
        await SecureStore.setItemAsync(INSTALLATION_OWNER_KEY, profileId);
      }
      if (activeProfile !== profileId) return 'idle';
      const projectId = Constants.easConfig?.projectId ?? Constants.expoConfig?.extra?.eas?.projectId
        ?? process.env.EXPO_PUBLIC_EAS_PROJECT_ID;
      if (!projectId) return 'configuration_missing';
      const notifications = await import('expo-notifications');
      if (Platform.OS === 'android') {
        await notifications.setNotificationChannelAsync('reminders', {
          name: '掃除のリマインダー',
          importance: notifications.AndroidImportance.DEFAULT,
        });
      }
      let permission = await notifications.getPermissionsAsync();
      if (!permission.granted && requestPermission && permission.canAskAgain) {
        permission = await notifications.requestPermissionsAsync();
      }
      if (!permission.granted && permission.ios?.status !== notifications.IosAuthorizationStatus.PROVISIONAL) {
        // Keep the locally stored token if the server release fails.
        await unregisterStoredToken(profileId).catch(() => undefined);
        return permission.canAskAgain ? 'permission_required' : 'permission_blocked';
      }
      if (activeProfile !== profileId) return 'idle';
      const token = await getExpoToken(notifications, projectId, devicePushToken);
      if (activeProfile !== profileId) return 'idle';
      const key = TOKEN_KEY_PREFIX + profileId;
      // Persist before the request so a partial failure can still be cleaned up at logout.
      await SecureStore.setItemAsync(key, token);
      if (activeProfile !== profileId) return 'idle';
      const { error } = await withDeviceRequestTimeout(signal => client.rpc('register_notification_device', {
        p_expected_owner: profileId, p_installation: installation,
        p_token: token, p_device_name: Device.modelName ?? null,
      }).abortSignal(signal));
      if (error) throw error;
      return 'registered';
    } catch {
      return 'error';
    }
  });
}

export function removePushDevice(profileId: string): Promise<boolean> {
  if (activeProfile === profileId) activeProfile = null;
  return runSerially(async () => {
    if (Platform.OS === 'web') return true;
    try {
      const existing = await loadPendingRelease();
      const installation = await SecureStore.getItemAsync(INSTALLATION_KEY);
      const token = await SecureStore.getItemAsync(TOKEN_KEY_PREFIX + profileId);
      if (!existing && !installation && !token) return true;
      const release = existing ?? { installation: installation ?? await getInstallation(), ownerId: profileId };
      await savePendingRelease(release);
      await retirePendingRelease(profileId, release);
      // The device cannot receive newly authorized deliveries. Earlier deliveries
      // may finish independently of the local logout.
      return true;
    } catch {
      return false;
    }
  });
}
