import { Link, router, usePathname, useSegments } from 'expo-router';
import Bell from 'lucide-react-native/icons/bell';
import { useEffect, useRef } from 'react';
import { Image, Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useCSSVariable } from 'uniwind';

import { useAuth } from '../features/auth/AuthProvider';
import { useNotificationInbox } from '../features/notifications/NotificationInbox';

const SUMICA_LOGO = require('../../assets/sumica-logo-transparent.png');
const MAX_TAP_INTERVAL_MS = 300;
const MAX_TAP_SEQUENCE_MS = 1000;

export function AppHeader() {
  const { top, left, right } = useSafeAreaInsets();
  const [routeGroup] = useSegments();
  const pathname = usePathname();
  const { session } = useAuth();
  const accentColor = String(useCSSVariable('--color-primary-dark'));
  const taps = useRef({ count: 0, firstAt: 0, lastAt: 0 });
  const pendingNavigation = useRef<ReturnType<typeof setTimeout> | null>(null);
  const { hasUnread, addTestNotification } = useNotificationInbox();

  useEffect(() => {
    return () => {
      if (pendingNavigation.current !== null) clearTimeout(pendingNavigation.current);
      pendingNavigation.current = null;
      taps.current = { count: 0, firstAt: 0, lastAt: 0 };
    };
  }, [pathname, session?.user.id]);

  function pressBell() {
    if (!__DEV__) {
      router.navigate('/notifications');
      return;
    }
    const now = Date.now();
    const previous = taps.current;
    if (pendingNavigation.current !== null) clearTimeout(pendingNavigation.current);
    const consecutive = previous.count > 0 && now - previous.lastAt <= MAX_TAP_INTERVAL_MS
      && now - previous.firstAt <= MAX_TAP_SEQUENCE_MS;
    taps.current = {
      count: consecutive ? previous.count + 1 : 1,
      firstAt: consecutive ? previous.firstAt : now,
      lastAt: now,
    };
    if (taps.current.count === 5 && session) {
      taps.current = { count: 0, firstAt: 0, lastAt: 0 };
      pendingNavigation.current = null;
      addTestNotification();
      return;
    }
    pendingNavigation.current = setTimeout(() => {
      taps.current = { count: 0, firstAt: 0, lastAt: 0 };
      pendingNavigation.current = null;
      router.navigate('/notifications');
    }, MAX_TAP_INTERVAL_MS);
  }

  return (
    <View className="bg-background" style={{ paddingTop: top, paddingLeft: left, paddingRight: right }}>
      <View className="mx-auto min-h-12 w-full max-w-[28rem] flex-row items-center justify-between gap-3 px-5">
        <Link href="/" dismissTo={routeGroup !== '(tabs)'} asChild>
          <Pressable accessibilityRole="link" accessibilityLabel="sumica ホームへ" className="min-h-11 justify-center">
            <Image accessible={false} source={SUMICA_LOGO} resizeMode="contain" className="h-9 w-36" />
          </Pressable>
        </Link>
        <Pressable accessibilityRole="button" accessibilityLabel={hasUnread ? '通知（未読あり）' : '通知'}
          onPress={pressBell} className="size-12 items-center justify-center rounded-full active:bg-primary-light">
          <Bell size={28} color={accentColor} />
          {hasUnread && <View className="absolute right-2 top-2 size-3 rounded-full border border-background bg-danger-dark" />}
        </Pressable>
      </View>
    </View>
  );
}
