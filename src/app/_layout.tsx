import '../../global.css';

import { Stack, usePathname } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { View } from 'react-native';
import { SafeAreaInsetsContext, useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppHeader } from '../components/AppHeader';
import { Footer, footerTab } from '../components/Footer';
import { LoadingSpinner } from '../components/LoadingSpinner';
import { ScreenLayout } from '../components/ScreenLayout';
import { AuthProvider, useAuth } from '../features/auth/AuthProvider';
import { NotificationInboxProvider } from '../features/notifications/NotificationInbox';

function RootNavigator() {
  const { session, isLoading } = useAuth();
  const insets = useSafeAreaInsets();

  const path = usePathname();
  const showFooter = !!session && !!footerTab(path);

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
    <NotificationInboxProvider key={session?.user.id ?? 'signed-out'} profileId={session?.user.id}>
      <View className="flex-1 bg-background">
        {!!session && <AppHeader />}
        <SafeAreaInsetsContext.Provider value={session ? { ...insets, top: 0, bottom: showFooter ? 0 : insets.bottom } : insets}>
          <Stack screenOptions={{ headerShown: false }}>
            <Stack.Protected guard={!session} redirectTo="(tabs)">
              <Stack.Screen name="(auth)/signin" />
              <Stack.Screen name="(auth)/signup" />
            </Stack.Protected>
            <Stack.Protected guard={!!session} redirectTo="(auth)/signin">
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
              <Stack.Screen name="settings/signout" />
            </Stack.Protected>
          </Stack>
        </SafeAreaInsetsContext.Provider>
        {showFooter && <Footer path={path} />}
      </View>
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
