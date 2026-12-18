import { router } from 'expo-router';
import { useEffect } from 'react';
import { AppState } from 'react-native';

import { canUsePushNotifications, registerPushDevice, setPushProfile } from './push-device';

export function usePushNotifications(profileId: string | undefined, onReceived: () => void) {
  useEffect(() => {
    setPushProfile(profileId ?? null);
    if (!profileId || !canUsePushNotifications()) return;
    const registeredProfile = profileId;
    let active = true;
    let lastResponse: string | undefined;
    let notificationSubscription: { remove: () => void } | undefined;
    let receivedSubscription: { remove: () => void } | undefined;
    let tokenSubscription: { remove: () => void } | undefined;

    async function initialize() {
      const notifications = await import('expo-notifications');
      if (!active) return;
      notifications.setNotificationHandler({
        handleNotification: async () => ({
          shouldShowBanner: false, shouldShowList: true, shouldPlaySound: false, shouldSetBadge: false,
        }),
      });
      function onResponse(response: import('expo-notifications').NotificationResponse) {
        if (!active || lastResponse === response.notification.request.identifier) return;
        const { profile_id, cleaning_target_id } = response.notification.request.content.data ?? {};
        if (profile_id !== registeredProfile) return;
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
      if (active && state === 'active') void registerPushDevice(registeredProfile);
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
