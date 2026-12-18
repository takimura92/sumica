import Constants, { ExecutionEnvironment } from 'expo-constants';
import * as Device from 'expo-device';
import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

import { supabase } from '../../lib/supabase';

export type PushDeviceStatus = 'idle' | 'registered' | 'permission_required' | 'unsupported' | 'configuration_missing' | 'error';

const TOKEN_KEY_PREFIX = 'sumica.push.';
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
  if (!token) return;
  if (!supabase) throw new Error('Supabase is not configured.');
  const { error } = await supabase.from('push_tokens').delete()
    .eq('profile_id', profileId).eq('expo_push_token', token);
  if (error) throw error;
  const { data, error: lookupError } = await supabase.from('push_tokens')
    .select('id').eq('profile_id', profileId).eq('expo_push_token', token).maybeSingle();
  if (lookupError || data) throw lookupError ?? new Error('Could not unregister this device.');
  await SecureStore.deleteItemAsync(key);
}

export function registerPushDevice(profileId: string, requestPermission = false): Promise<PushDeviceStatus> {
  return runSerially(async () => {
    if (activeProfile !== profileId) return 'idle';
    if (!canUsePushNotifications()) return 'unsupported';
    const projectId = Constants.easConfig?.projectId ?? Constants.expoConfig?.extra?.eas?.projectId
      ?? process.env.EXPO_PUBLIC_EAS_PROJECT_ID;
    if (!projectId || !supabase) return 'configuration_missing';

    try {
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
      const { data: token } = await notifications.getExpoPushTokenAsync({ projectId });
      if (activeProfile !== profileId) return 'idle';
      const key = TOKEN_KEY_PREFIX + profileId;
      const previous = await SecureStore.getItemAsync(key);
      if (previous && previous !== token) await unregisterStoredToken(profileId);
      // Persist before the request so a partial failure can still be cleaned up at logout.
      await SecureStore.setItemAsync(key, token);
      const { error } = await supabase.from('push_tokens').upsert({
        profile_id: profileId,
        expo_push_token: token,
        device_name: Device.modelName ?? null,
      }, { onConflict: 'expo_push_token' });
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
