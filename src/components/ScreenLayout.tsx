import type { PropsWithChildren } from 'react';
import { ScrollView, Text, View } from 'react-native';
import { GestureDetector, type NativeGesture } from 'react-native-gesture-handler';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

type ScreenLayoutProps = PropsWithChildren<{
  title: string;
  align?: 'center' | 'top';
  compact?: boolean;
  keyboardShouldPersistTaps?: 'handled';
  scrollGesture?: NativeGesture;
}>;

export function ScreenLayout({ title, align = 'center', compact = false, children, keyboardShouldPersistTaps, scrollGesture }: ScreenLayoutProps) {
  const insets = useSafeAreaInsets();

  const content = (
    <ScrollView
      className="flex-1"
      keyboardShouldPersistTaps={keyboardShouldPersistTaps}
      contentContainerClassName={align === 'top'
        ? compact ? 'grow px-4 py-5' : 'grow p-6 pt-10'
        : 'grow justify-center p-6'}
    >
      <View className={compact ? 'mx-auto w-full max-w-[22rem] gap-3' : 'mx-auto w-full max-w-sm gap-5'}>
        <Text
          accessibilityRole="header"
          className={`font-semibold text-text-primary ${compact ? 'text-2xl' : 'text-3xl'} ${align === 'center' ? 'text-center' : ''}`}
        >
          {title}
        </Text>
        {children}
      </View>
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
