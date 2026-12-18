import { router } from 'expo-router';
import { useEffect } from 'react';
import { AppState } from 'react-native';

import { canUsePushNotifications, registerPushDevice, setPushProfile } from './push-device';

export function usePushNotifications(profileId: string | undefined, onReceived: () => void) {
  useEffect(() => {
    setPushProfile(profileId ?? null);
    if (!canUsePushNotifications()) return;
    const registeredProfile = profileId;
    let active = true;
    let lastResponse: string | undefined;
    let notificationSubscription: { remove: () => void } | undefined;
    let receivedSubscription: { remove: () => void } | undefined;
    let tokenSubscription: { remove: () => void } | undefined;

    async function dismissForeignNotifications() {
      const notifications = await import('expo-notifications');
      const presented = await notifications.getPresentedNotificationsAsync();
      if (!active) return;
      await Promise.all(presented
        .filter(notification => !registeredProfile || notification.request.content.data?.profile_id !== registeredProfile)
        .map(notification => notifications.dismissNotificationAsync(notification.request.identifier)));
    }

    async function initialize() {
      const notifications = await import('expo-notifications');
      if (!active) return;
      notifications.setNotificationHandler({
        handleNotification: async notification => ({
          shouldShowBanner: false,
          shouldShowList: active && !!registeredProfile && notification.request.content.data?.profile_id === registeredProfile,
          shouldPlaySound: false, shouldSetBadge: false,
        }),
      });
      void dismissForeignNotifications().catch(() => undefined);
      if (!registeredProfile) return;
      function onResponse(response: import('expo-notifications').NotificationResponse) {
        if (!active || lastResponse === response.notification.request.identifier) return;
        const { profile_id, cleaning_target_id } = response.notification.request.content.data ?? {};
        if (profile_id !== registeredProfile) {
          void notifications.clearLastNotificationResponseAsync().catch(() => undefined);
          return;
        }
        lastResponse = response.notification.request.identifier;
        if (typeof cleaning_target_id === 'string') {
          router.navigate({ pathname: '/cleaning/[targetId]/record', params: { targetId: cleaning_target_id } });
        } else {
          router.navigate('/notifications');
        }
        void notifications.clearLastNotificationResponseAsync().catch(() => undefined);
      }
      notificationSubscription = notifications.addNotificationResponseReceivedListener(onResponse);
      receivedSubscription = notifications.addNotificationReceivedListener(notification => {
        if (active && notification.request.content.data?.profile_id === registeredProfile) onReceived();
      });
      tokenSubscription = notifications.addPushTokenListener(token => {
        if (active) void registerPushDevice(registeredProfile, false, token);
      });
      const last = await notifications.getLastNotificationResponseAsync();
      if (active && last) onResponse(last);
      if (active) await registerPushDevice(registeredProfile);
    }

    void initialize().catch(() => undefined);
    const appState = AppState.addEventListener('change', state => {
      if (active && state === 'active') {
        void dismissForeignNotifications().catch(() => undefined);
        if (registeredProfile) void registerPushDevice(registeredProfile);
      }
    });
    return () => {
      active = false;
      appState.remove();
      notificationSubscription?.remove();
      tokenSubscription?.remove();
      receivedSubscription?.remove();
      setPushProfile(null);
    };
  }, [profileId, onReceived]);
}
