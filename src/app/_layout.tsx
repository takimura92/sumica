import '../../global.css';

import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';

import { AuthProvider, useAuth } from '../features/auth/AuthProvider';

function RootNavigator() {
  const { session, isLoading } = useAuth();

  if (isLoading) {
    return null;
  }

  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Protected guard={session === null} redirectTo="/">
        <Stack.Screen name="(auth)/signin" />
        <Stack.Screen name="(auth)/signup" />
      </Stack.Protected>

      <Stack.Protected guard={session !== null} redirectTo="/signin">
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="rooms/new" />
        <Stack.Screen name="rooms/templates" />
        <Stack.Screen name="rooms/[roomId]/index" />
        <Stack.Screen name="rooms/[roomId]/furniture" />
        <Stack.Screen name="cleaning/history" />
        <Stack.Screen name="cleaning/[targetId]/index" />
        <Stack.Screen name="cleaning/[targetId]/record" />
        <Stack.Screen name="environment/input" />
        <Stack.Screen name="risk-assessment/index" />
        <Stack.Screen name="risk-assessment/priorities" />
        <Stack.Screen name="settings/account" />
        <Stack.Screen name="settings/notifications" />
      </Stack.Protected>
    </Stack>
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