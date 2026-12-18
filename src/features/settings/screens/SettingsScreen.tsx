import { Link, type Href } from 'expo-router';
import Bell from 'lucide-react-native/icons/bell';
import BookOpen from 'lucide-react-native/icons/book-open';
import ChevronRight from 'lucide-react-native/icons/chevron-right';
import House from 'lucide-react-native/icons/house';
import LayoutGrid from 'lucide-react-native/icons/layout-grid';
import LogOut from 'lucide-react-native/icons/log-out';
import MapPin from 'lucide-react-native/icons/map-pin';
import UserRound from 'lucide-react-native/icons/user-round';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useCSSVariable } from 'uniwind';

import { useTutorial } from '../../onboarding/TutorialProvider';

const sections = [
  {
    title: '部屋・家具',
    items: [
      { label: '部屋の管理', href: '/settings/rooms', icon: House },
      { label: '間取りの編集', href: '/settings/layout', icon: LayoutGrid },
    ],
  },
  {
    title: '環境・通知',
    items: [
      { label: '地域設定', href: '/settings/region', icon: MapPin },
      { label: '通知設定', href: '/settings/notifications', icon: Bell },
    ],
  },
  {
    title: 'アカウント',
    items: [
      { label: 'プロフィール', href: '/settings/account', icon: UserRound },
      { label: 'ログアウト', href: '/settings/signout', icon: LogOut },
    ],
  },
] satisfies { title: string; items: { label: string; href: Href; icon: typeof House }[] }[];

export function SettingsScreen() {
  const { startTutorial } = useTutorial();
  const insets = useSafeAreaInsets();
  const danger = useCSSVariable('--color-danger-dark');
  const iconColor = useCSSVariable('--color-text-secondary');

  return (
    <View
      className="flex-1 bg-background"
      style={{ paddingTop: insets.top, paddingLeft: insets.left, paddingRight: insets.right }}
    >
      <ScrollView className="flex-1">
        <View className="mx-auto w-full max-w-lg gap-6 px-4 pb-8 pt-8">
          <Text accessibilityRole="header" className="px-1 text-2xl font-bold text-text-primary">
            設定
          </Text>

          {sections.map(({ title, items }) => (
            <View key={title} className="gap-1.5">
              <Text accessibilityRole="header" className="px-3 text-sm font-medium text-primary-dark">
                {title}
              </Text>
              <View className="overflow-hidden rounded-xl bg-surface">
                {items.map(({ href, label, icon: Icon }, index) => {
                  const isSignOut = href === '/settings/signout';

                  return (
                    <View key={href}>
                      {index > 0 && <View className="ml-12 border-t border-border" />}
                      <Link href={href} asChild>
                        <Pressable
                          accessibilityRole="link"
                          className={isSignOut
                            ? 'min-h-14 flex-row items-center gap-3 px-4 py-2 active:bg-danger-light'
                            : 'min-h-14 flex-row items-center gap-3 px-4 py-2 active:bg-primary-light'}
                        >
                          <Icon color={isSignOut ? danger : iconColor} size={20} />
                          <Text className={isSignOut ? 'flex-1 text-sm font-medium text-danger-dark' : 'flex-1 text-sm text-text-primary'}>{label}</Text>
                          <ChevronRight color={isSignOut ? danger : iconColor} size={15} />
                        </Pressable>
                      </Link>
                    </View>
                  );
                })}
              </View>
            </View>
          ))}
          <View className="gap-1.5">
            <Text accessibilityRole="header" className="px-3 text-sm font-medium text-primary-dark">ヘルプ</Text>
            <Pressable accessibilityRole="button" onPress={startTutorial} className="min-h-14 flex-row items-center gap-3 rounded-xl bg-surface px-4 py-2 active:bg-primary-light">
              <BookOpen color={iconColor} size={20} />
              <Text className="flex-1 text-sm text-text-primary">使い方ガイドをもう一度見る</Text>
              <ChevronRight color={iconColor} size={15} />
            </Pressable>
          </View>
        </View>
      </ScrollView>
    </View>
  );
}
