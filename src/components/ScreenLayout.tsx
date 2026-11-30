import type { PropsWithChildren } from 'react';
import { ScrollView, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

type ScreenLayoutProps = PropsWithChildren<{ title: string }>;

export function ScreenLayout({ title, children }: ScreenLayoutProps) {
  const insets = useSafeAreaInsets();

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
      <ScrollView className="flex-1" contentContainerClassName="grow justify-center p-6">
        <View className="mx-auto w-full max-w-sm gap-5">
          <Text accessibilityRole="header" className="text-center text-3xl font-semibold text-text-primary">
            {title}
          </Text>
          {children}
        </View>
      </ScrollView>
    </View>
  );
}
