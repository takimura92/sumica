import { Tabs } from 'expo-router';
import ChartNoAxesCombined from 'lucide-react-native/icons/chart-no-axes-combined';
import ClipboardList from 'lucide-react-native/icons/clipboard-list';
import House from 'lucide-react-native/icons/house';
import Settings from 'lucide-react-native/icons/settings';
import { View } from 'react-native';
import { useCSSVariable } from 'uniwind';

export function Footer() {
  const activeColor = useCSSVariable('--color-primary-dark');
  const inactiveColor = useCSSVariable('--color-text-secondary');
  const borderColor = useCSSVariable('--color-border');
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: String(activeColor),
        tabBarInactiveTintColor: String(inactiveColor),
        tabBarBackground: () => <View className="flex-1 bg-surface" />,
        tabBarStyle: { borderTopColor: String(borderColor) },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: 'ホーム',
          tabBarIcon: ({ color, size }) => <House color={color} size={size} />,
        }}
      />
      <Tabs.Screen
        name="cleaning"
        options={{
          title: '掃除一覧',
          tabBarIcon: ({ color, size }) => <ClipboardList color={color} size={size} />,
        }}
      />
      <Tabs.Screen
        name="analytics"
        options={{
          title: '分析',
          tabBarIcon: ({ color, size }) => <ChartNoAxesCombined color={color} size={size} />,
        }}
      />
      <Tabs.Screen
        name="settings"
        options={{
          title: '設定',
          tabBarIcon: ({ color, size }) => <Settings color={color} size={size} />,
        }}
      />
    </Tabs>
  );
}
