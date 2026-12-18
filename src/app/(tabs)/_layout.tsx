import { Tabs } from 'expo-router';

export default function TabLayout() {
  return (
    <Tabs tabBar={() => null} screenOptions={{ headerShown: false, freezeOnBlur: true }}>
      <Tabs.Screen name="index" options={{ title: 'ホーム' }} />
      <Tabs.Screen name="cleaning" options={{ title: '掃除一覧' }} />
      <Tabs.Screen name="analytics" options={{ title: '分析' }} />
      <Tabs.Screen name="settings" options={{ title: '設定' }} />
    </Tabs>
  );
}
