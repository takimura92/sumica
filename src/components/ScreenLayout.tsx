import type { PropsWithChildren } from 'react';
import { ScrollView, Text, View } from 'react-native';
import { GestureDetector, type NativeGesture } from 'react-native-gesture-handler';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

type ScreenLayoutProps = PropsWithChildren<{
  title: string;
  align?: 'center' | 'top';
  keyboardShouldPersistTaps?: 'handled';
  scrollGesture?: NativeGesture;
}>;

export function ScreenLayout({ title, align = 'center', children, keyboardShouldPersistTaps, scrollGesture }: ScreenLayoutProps) {
  const insets = useSafeAreaInsets();

  const content = (
    <ScrollView
      className="flex-1"
      keyboardShouldPersistTaps={keyboardShouldPersistTaps}
      contentContainerClassName={align === 'top' ? 'grow p-6 pt-10' : 'grow justify-center p-6'}
    >
      <View className="mx-auto w-full max-w-sm gap-5">
        <Text
          accessibilityRole="header"
          className={align === 'top'
            ? 'text-3xl font-semibold text-text-primary'
            : 'text-center text-3xl font-semibold text-text-primary'}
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
