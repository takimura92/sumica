import Constants, { ExecutionEnvironment } from 'expo-constants';
import * as Crypto from 'expo-crypto';
import * as Device from 'expo-device';
import type { DevicePushToken } from 'expo-notifications';
import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

import { supabase } from '../../lib/supabase';
import { waitForNotificationDelivery } from './notification-data';

export type PushDeviceStatus = 'idle' | 'registered' | 'permission_required' | 'unsupported' | 'configuration_missing' | 'error';

const TOKEN_KEY_PREFIX = 'sumica.push.';
const INSTALLATION_KEY = 'sumica.push-installation';
const INSTALLATION_OWNER_KEY = 'sumica.push-installation-owner';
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

async function unregisterStoredToken(profileId: string) {
  if (Platform.OS === 'web') return;
  const key = TOKEN_KEY_PREFIX + profileId;
  const token = await SecureStore.getItemAsync(key);
  const storedInstallation = await SecureStore.getItemAsync(INSTALLATION_KEY);
  if (!token && !storedInstallation) return;
  const installation = await getInstallation();
  if (!supabase) throw new Error('Supabase is not configured.');
  const { error } = await supabase.rpc('release_notification_device', {
    p_expected_owner: profileId, p_installation: installation, p_legacy_token: token,
  });
  if (error) throw error;
  const client = supabase;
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
      const installation = await getInstallation();
      const previousOwner = await SecureStore.getItemAsync(INSTALLATION_OWNER_KEY);
      if (activeProfile !== profileId) return 'idle';
      if (previousOwner !== profileId) {
        await unregisterStoredToken(profileId);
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
        await unregisterStoredToken(profileId);
        return 'permission_required';
      }
      if (activeProfile !== profileId) return 'idle';
      const token = await getExpoToken(notifications, projectId, devicePushToken);
      if (activeProfile !== profileId) return 'idle';
      const key = TOKEN_KEY_PREFIX + profileId;
      // Persist before the request so a partial failure can still be cleaned up at logout.
      await SecureStore.setItemAsync(key, token);
      if (activeProfile !== profileId) return 'idle';
      const { error } = await supabase.rpc('register_notification_device', {
        p_expected_owner: profileId, p_installation: installation,
        p_token: token, p_device_name: Device.modelName ?? null,
      });
      if (error) throw error;
      return 'registered';
    } catch {
      return 'error';
    }
  });
}

export function removePushDevice(profileId: string): Promise<void> {
  if (activeProfile === profileId) activeProfile = null;
  return runSerially(() => unregisterStoredToken(profileId));
}
