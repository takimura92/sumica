import { Link, type Href } from 'expo-router';
import ChevronRight from 'lucide-react-native/icons/chevron-right';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useCSSVariable } from 'uniwind';

const sections = [
  {
    title: '部屋・家具',
    items: [
      { label: '部屋の管理', href: '/settings/rooms' },
      { label: '家具の管理', href: '/settings/furniture' },
      { label: '間取りの編集', href: '/settings/layout' },
    ],
  },
  {
    title: '環境・通知',
    items: [
      { label: '地域設定', href: '/settings/region' },
      { label: '通知設定', href: '/settings/notifications' },
    ],
  },
  {
    title: 'アカウント',
    items: [
      { label: 'プロフィール', href: '/settings/account' },
      { label: 'ログアウト', href: '/settings/signout' },
    ],
  },
] satisfies { title: string; items: { label: string; href: Href }[] }[];

export function SettingsScreen() {
  const insets = useSafeAreaInsets();
  const chevronColor = String(useCSSVariable('--color-text-secondary'));

  return (
    <View
      className="flex-1 bg-background"
      style={{ paddingTop: insets.top, paddingLeft: insets.left, paddingRight: insets.right }}
    >
      <ScrollView contentContainerClassName="px-5 pb-8 pt-4">
        <View className="mx-auto w-full max-w-md gap-4">
          <Text accessibilityRole="header" className="text-2xl font-bold text-text-primary">
            設定
          </Text>

          {sections.map(({ title, items }) => (
            <View key={title} className="gap-1.5">
              <Text accessibilityRole="header" className="text-base font-bold text-text-primary">
                {title}
              </Text>
              <View className="overflow-hidden rounded-xl border border-border bg-surface py-1">
                {items.map(({ href, label }) => (
                  <Link key={href} href={href} asChild>
                    <Pressable
                      accessibilityRole="link"
                      className="min-h-11 flex-row items-center justify-between gap-3 px-4 py-2 active:bg-primary-light"
                    >
                      <Text className="flex-1 text-base text-text-primary">{label}</Text>
                      <ChevronRight color={chevronColor} size={15} />
                    </Pressable>
                  </Link>
                ))}
              </View>
            </View>
          ))}
        </View>
      </ScrollView>
    </View>
  );
}
