import { Link, useSegments } from 'expo-router';
import Bell from 'lucide-react-native/icons/bell';
import { Image, Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useCSSVariable } from 'uniwind';

const SUMICA_LOGO = require('../../assets/sumica-logo-transparent.png');

export function AppHeader() {
  const { top, left, right } = useSafeAreaInsets();
  const [routeGroup] = useSegments();
  const accentColor = String(useCSSVariable('--color-primary-dark'));

  return (
    <View className="bg-background" style={{ paddingTop: top, paddingLeft: left, paddingRight: right }}>
      <View className="mx-auto min-h-12 w-full max-w-[28rem] flex-row items-center justify-between gap-3 px-5">
        <Link href="/" dismissTo={routeGroup !== '(tabs)'} asChild>
          <Pressable accessibilityRole="link" accessibilityLabel="sumica ホームへ" className="min-h-11 justify-center">
            <Image accessible={false} source={SUMICA_LOGO} resizeMode="contain" className="h-9 w-36" />
          </Pressable>
        </Link>
        <Link href="/settings/notifications" asChild>
          <Pressable accessibilityRole="link" accessibilityLabel="通知設定" className="size-12 items-center justify-center rounded-full active:bg-primary-light">
            <Bell size={28} color={accentColor} />
          </Pressable>
        </Link>
      </View>
    </View>
  );
}
