import 'react-native-url-polyfill/auto';

import { createClient } from '@supabase/supabase-js';
import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

import { isLegacyConfirmationCallback } from '../features/auth/auth-validation';

const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL;
const supabaseKey = process.env.EXPO_PUBLIC_SUPABASE_KEY;
export const legacyConfirmation = Platform.OS === 'web' && typeof window !== 'undefined'
  && isLegacyConfirmationCallback(new URL(window.location.href));

export const supabase = supabaseUrl && supabaseKey
  ? createClient(supabaseUrl, supabaseKey, {
      auth: {
        ...(Platform.OS !== 'web' ? {
          storage: {
            getItem: SecureStore.getItemAsync,
            setItem: SecureStore.setItemAsync,
            removeItem: SecureStore.deleteItemAsync,
          },
        } : {}),
        persistSession: true,
        autoRefreshToken: true,
        // Only legacy registration callbacks establish a normal browser session.
        detectSessionInUrl: legacyConfirmation ? isLegacyConfirmationCallback : false,
      },
    })
  : null;

// A password recovery session is temporary and must never replace the app session.
export function createRecoveryClient() {
  if (!supabaseUrl || !supabaseKey) return null;
  return createClient(supabaseUrl, supabaseKey, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false, storageKey: 'sumica-password-recovery' },
  });
}
