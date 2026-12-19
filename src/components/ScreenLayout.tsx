import { useCallback, useRef, type ComponentRef, type PropsWithChildren } from 'react';
import { ScrollView, Text, View, type NativeScrollEvent, type NativeSyntheticEvent } from 'react-native';
import { GestureDetector, type NativeGesture } from 'react-native-gesture-handler';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { TutorialScrollContext, useTutorialLayoutChange } from '../features/onboarding/tutorial-targets';

type ScreenLayoutProps = PropsWithChildren<{
  title: string;
  align?: 'center' | 'top';
  compact?: boolean;
  keyboardShouldPersistTaps?: 'handled';
  scrollGesture?: NativeGesture;
}>;

export function ScreenLayout({ title, align = 'center', compact = false, children, keyboardShouldPersistTaps, scrollGesture }: ScreenLayoutProps) {
  const insets = useSafeAreaInsets();
  const scrollRef = useRef<ComponentRef<typeof ScrollView>>(null);
  const scrollOffset = useRef(0);
  const notifyLayout = useTutorialLayoutChange();
  const onScroll = useCallback((event: NativeSyntheticEvent<NativeScrollEvent>) => {
    scrollOffset.current = event.nativeEvent.contentOffset.y;
    notifyLayout();
  }, [notifyLayout]);
  const scrollBy = useCallback((delta: number) => {
    scrollRef.current?.scrollTo({ y: Math.max(0, scrollOffset.current + delta), animated: false });
  }, []);

  const content = (
    <ScrollView
      ref={scrollRef}
      onScroll={onScroll}
      onContentSizeChange={notifyLayout}
      scrollEventThrottle={32}
      className="flex-1"
      keyboardShouldPersistTaps={keyboardShouldPersistTaps}
      contentContainerClassName={align === 'top'
        ? compact ? 'grow px-4 py-5' : 'grow p-6 pt-10'
        : 'grow justify-center p-6'}
    >
      <TutorialScrollContext.Provider value={scrollBy}>
        <View className={compact ? 'mx-auto w-full max-w-[22rem] gap-3' : 'mx-auto w-full max-w-sm gap-5'}>
          <Text
            accessibilityRole="header"
            className={`font-semibold text-text-primary ${compact ? 'text-xl' : 'text-2xl'} ${align === 'center' ? 'text-center' : ''}`}
          >
            {title}
          </Text>
          {children}
        </View>
      </TutorialScrollContext.Provider>
    </ScrollView>
  );

  return (
    <View
      className="flex-1 bg-background"
      style={{
        paddingTop: insets.top,
        paddingRight: insets.right,
        paddingBottom: insets.bottom,
        paddingLeft: insets.left,
      }}
    >
      {scrollGesture ? <GestureDetector gesture={scrollGesture}>{content}</GestureDetector> : content}
    </View>
  );
}
