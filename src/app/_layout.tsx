import '../../global.css';

import { router, Stack, usePathname } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useRef } from 'react';
import { View } from 'react-native';
import { SafeAreaInsetsContext, useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppHeader } from '../components/AppHeader';
import { Footer, footerTab } from '../components/Footer';
import { LoadingSpinner } from '../components/LoadingSpinner';
import { ScreenLayout } from '../components/ScreenLayout';
import { AuthProvider, useAuth } from '../features/auth/AuthProvider';
import { NotificationInboxProvider } from '../features/notifications/NotificationInbox';
import { TutorialProvider } from '../features/onboarding/TutorialProvider';
import { legacyConfirmation } from '../lib/supabase';

function RootNavigator() {
  const { session, isLoading, recoveryLink } = useAuth();
  const insets = useSafeAreaInsets();

  const path = usePathname();
  const confirmationHandled = useRef(false);
  const signedIn = !!session && !recoveryLink;
  const regionPending = signedIn && session.user.user_metadata.onboarding_region_pending === true;
  const showAppNavigation = signedIn && !regionPending;
  const showFooter = showAppNavigation && !!footerTab(path);
  const notificationProfileId = signedIn ? session.user.id : undefined;

  useEffect(() => {
    if (isLoading || !legacyConfirmation || recoveryLink || confirmationHandled.current) return;
    confirmationHandled.current = true;
    // Replace the router state too, so an initial URL containing credentials cannot be restored.
    router.replace(regionPending ? '/onboarding/region' : signedIn ? '/' : '/signin');
  }, [isLoading, recoveryLink, signedIn, regionPending]);

  if (isLoading) {
    return (
      <ScreenLayout title="sumica">
        <View className="items-center">
          <LoadingSpinner label="ログイン状態を確認しています" />
        </View>
      </ScreenLayout>
    );
  }

  return (
    <NotificationInboxProvider key={notificationProfileId ?? 'signed-out'} profileId={notificationProfileId}>
      <TutorialProvider>
        <View className="flex-1 bg-background">
          {showAppNavigation && <AppHeader />}
          <SafeAreaInsetsContext.Provider value={showAppNavigation ? { ...insets, top: 0, bottom: showFooter ? 0 : insets.bottom } : insets}>
            <Stack screenOptions={{ headerShown: false, freezeOnBlur: true }}>
              <Stack.Protected guard={!session && !recoveryLink} redirectTo={recoveryLink ? "(auth)/reset-password" : regionPending ? "onboarding/region" : "(tabs)"}>
                <Stack.Screen name="(auth)/signin" />
                <Stack.Screen name="(auth)/signup" />
              </Stack.Protected>
              <Stack.Protected guard={!session || !!recoveryLink}>
                <Stack.Screen name="(auth)/reset-password" />
              </Stack.Protected>
              <Stack.Protected guard={regionPending} redirectTo={signedIn ? "(tabs)" : recoveryLink ? "(auth)/reset-password" : "(auth)/signin"}>
                <Stack.Screen name="onboarding/region" />
              </Stack.Protected>
              <Stack.Protected guard={showAppNavigation} redirectTo={regionPending ? "onboarding/region" : recoveryLink ? "(auth)/reset-password" : "(auth)/signin"}>
                <Stack.Screen name="(tabs)" />
                <Stack.Screen name="cleaning/history" />
                <Stack.Screen name="cleaning/[targetId]/index" />
                <Stack.Screen name="cleaning/[targetId]/record" />
                <Stack.Screen name="environment/input" />
                <Stack.Screen name="risk-assessment/priorities" />
                <Stack.Screen name="rooms/new" />
                <Stack.Screen name="rooms/templates" />
                <Stack.Screen name="rooms/[roomId]/index" />
                <Stack.Screen name="rooms/[roomId]/furniture" />
                <Stack.Screen name="settings/[section]" />
                <Stack.Screen name="settings/account" />
                <Stack.Screen name="settings/notifications" />
                <Stack.Screen name="notifications" options={{ presentation: 'transparentModal', contentStyle: { backgroundColor: 'transparent' } }} />
                <Stack.Screen name="settings/region" />
              </Stack.Protected>
              <Stack.Protected guard={signedIn} redirectTo={recoveryLink ? "(auth)/reset-password" : "(auth)/signin"}>
                <Stack.Screen name="settings/signout" />
              </Stack.Protected>
            </Stack>
          </SafeAreaInsetsContext.Provider>
          {showFooter && <Footer path={path} />}
        </View>
      </TutorialProvider>
    </NotificationInboxProvider>
  );
}

export default function RootLayout() {
  return (
    <AuthProvider>
      <RootNavigator />
      <StatusBar style="auto" />
    </AuthProvider>
  );
}
