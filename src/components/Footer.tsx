import { router } from 'expo-router';
import ChartNoAxesCombined from 'lucide-react-native/icons/chart-no-axes-combined';
import ClipboardList from 'lucide-react-native/icons/clipboard-list';
import House from 'lucide-react-native/icons/house';
import Settings from 'lucide-react-native/icons/settings';
import { useEffect, useState, type ReactNode } from 'react';
import { Pressable, Text, View } from 'react-native';
import { GestureDetector, GestureHandlerRootView, usePanGesture } from 'react-native-gesture-handler';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withSpring, type SharedValue } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { scheduleOnRN } from 'react-native-worklets';
import { useCSSVariable } from 'uniwind';
import { useTutorialAnchor, useTutorialLayoutChange } from '../features/onboarding/tutorial-targets';

const tabs = [
  { href: '/', label: 'ホーム', icon: House, details: [] },
  { href: '/cleaning', label: '掃除一覧', icon: ClipboardList, details: ['/cleaning/history'] },
  { href: '/analytics', label: '分析', icon: ChartNoAxesCombined, details: ['/risk-assessment/priorities'] },
  { href: '/settings', label: '設定', icon: Settings, details: [
    '/settings/rooms', '/settings/layout', '/settings/region', '/settings/notifications',
  ] },
] as const;

const lastIndex = tabs.length - 1;

export function footerTab(path: string) {
  return tabs.find(tab => tab.href === path || tab.details.some(detail => detail === path));
}

function MagnifiedIcon({ position, index, children }: {
  position: SharedValue<number>;
  index: number;
  children: ReactNode;
}) {
  const style = useAnimatedStyle(() => {
    const distance = Math.abs(position.get() - index);
    const focus = Math.max(0, 1 - distance * distance * 4);
    return { transform: [{ scale: 1 + 0.19 * focus }, { translateY: -focus }] };
  });
  return <Animated.View style={style}>{children}</Animated.View>;
}

function GlassLens({ position, width }: { position: SharedValue<number>; width: number }) {
  const style = useAnimatedStyle(() => {
    const x = position.get();
    // Stretch between tab centers and settle back into a capsule.
    const stretch = Math.sin(Math.PI * x) ** 2;
    return {
      width,
      transform: [{ translateX: width * x }, { scaleX: 1 + stretch * 0.14 }, { scaleY: 1 - stretch * 0.06 }],
    };
  });
  return (
    <Animated.View pointerEvents="none" className="absolute inset-y-1 left-0 px-1" style={style}>
      <View className="flex-1 overflow-hidden rounded-full border border-primary/30 bg-primary-light">
        <View className="absolute inset-x-0 top-0 h-1/2 rounded-full bg-surface/40" />
        <View className="absolute inset-0 rounded-full border-x border-t-2 border-surface/80" />
        <View className="absolute inset-x-2 bottom-0 h-0.5 rounded-full bg-primary/15" />
      </View>
    </Animated.View>
  );
}

function lensPosition(x: number, width: number) {
  'worklet';
  return Math.max(0, Math.min(lastIndex, x / width - 0.5));
}

function settle(index: number, reduced: boolean) {
  'worklet';
  return reduced ? index : withSpring(index, {
    stiffness: 310, damping: 30, mass: 0.85, overshootClamping: true,
  });
}

export function Footer({ path }: { path: string }) {
  const settingsAnchor = useTutorialAnchor('footer-settings');
  const cleaningAnchor = useTutorialAnchor('footer-cleaning');
  const analyticsAnchor = useTutorialAnchor('footer-analytics');
  const notifyLayout = useTutorialLayoutChange();
  const current = footerTab(path);
  const index = tabs.findIndex(tab => tab === current);
  const [width, setWidth] = useState(0);
  const position = useSharedValue(index);
  const reduced = useReducedMotion();
  const didDrag = useSharedValue(false);
  useEffect(() => {
    position.set(settle(index, reduced));
  }, [index, position, reduced]);

  function openTab(target: number) {
    const href = tabs[target].href;
    if (path !== current?.href) router.dismissTo(href);
    else if (href !== path) router.navigate(href);
  }

  const pan = usePanGesture({
    enabled: width > 0,
    activeOffsetX: [-6, 6],
    failOffsetY: [-16, 16],
    maxPointers: 1,
    onBegin: () => {
      'worklet';
      didDrag.set(false);
    },
    onActivate: ({ x }) => {
      'worklet';
      didDrag.set(true);
      position.set(lensPosition(x, width));
    },
    onUpdate: ({ x }) => {
      'worklet';
      position.set(lensPosition(x, width));
    },
    onDeactivate: ({ canceled, x }) => {
      'worklet';
      const target = canceled ? index : Math.round(lensPosition(x, width));
      position.set(settle(target, reduced));
      if (!canceled) scheduleOnRN(openTab, target);
    },
  });

  const active = String(useCSSVariable('--color-primary-dark'));
  const inactive = String(useCSSVariable('--color-text-secondary'));
  const { left, right, bottom } = useSafeAreaInsets();

  return (
    <View className="border-t border-border bg-surface">
      <GestureHandlerRootView style={{ paddingLeft: left, paddingRight: right, paddingBottom: bottom }}>
        <GestureDetector gesture={pan} touchAction="pan-y">
          <View className="mx-auto w-full max-w-lg flex-row overflow-hidden"
            onLayout={event => {
              setWidth(event.nativeEvent.layout.width / tabs.length);
              notifyLayout();
            }}>
            {width > 0 && <GlassLens position={position} width={width} />}
            {tabs.map(({ href, label, icon: Icon }, i) => {
              const selected = index === i;
              return (
                <Pressable ref={href === '/settings' ? settingsAnchor : href === '/cleaning' ? cleaningAnchor : href === '/analytics' ? analyticsAnchor : undefined} key={href} accessibilityRole="tab" accessibilityState={{ selected }}
                  onPress={({ nativeEvent }) => {
                    // A virtual click has no touch sequence and a web click count of zero.
                    const pointerPress = 'detail' in nativeEvent
                      ? Number(nativeEvent.detail) > 0
                      : 'touches' in nativeEvent;
                    if (pointerPress && didDrag.get()) {
                      didDrag.set(false);
                      return;
                    }
                    openTab(i);
                  }}
                  className="relative z-10 min-h-16 flex-1 items-center justify-center gap-1 py-2 active:opacity-75">
                  <MagnifiedIcon position={position} index={i}>
                    <Icon size={21} color={selected ? active : inactive} strokeWidth={selected ? 2.25 : 2} />
                  </MagnifiedIcon>
                  <Text className={selected ? 'text-xs font-bold text-primary-dark' : 'text-xs font-medium text-text-secondary'}>{label}</Text>
                </Pressable>
              );
            })}
          </View>
        </GestureDetector>
      </GestureHandlerRootView>
    </View>
  );
}
