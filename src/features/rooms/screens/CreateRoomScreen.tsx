import { Link, useLocalSearchParams } from 'expo-router';
import { Platform, Pressable, Text } from 'react-native';
import { GestureHandlerRootView, useNativeGesture } from 'react-native-gesture-handler';

import { ScreenLayout } from '../../../components/ScreenLayout';
import { ScreenLink } from '../../../components/ScreenLink';
import { RoomSettingsForm } from '../components/RoomSettingsForm';
import { getRoomTemplate } from '../room-templates';

export function CreateRoomScreen() {
  const { templateId } = useLocalSearchParams<{ templateId?: string }>();
  const template = getRoomTemplate(templateId);
  const nativeScrollGesture = useNativeGesture({});
  const scrollGesture = Platform.OS === 'web' ? undefined : nativeScrollGesture;
  return (
    <GestureHandlerRootView className="flex-1">
      <ScreenLayout title="部屋登録" align="top" keyboardShouldPersistTaps="handled" scrollGesture={scrollGesture}>
        <Link href="/rooms/templates" asChild>
          <Pressable accessibilityRole="link" className="min-h-12 items-center justify-center rounded-xl border border-border bg-surface px-4 py-3 active:bg-primary-light">
            <Text className="text-base font-semibold text-primary-dark">似ている部屋から作成</Text>
          </Pressable>
        </Link>
        {templateId && !template && <Text accessibilityRole="alert" className="rounded-xl bg-danger-light p-3 text-text-primary">テンプレートが見つかりません。一から部屋を作成できます。</Text>}
        <RoomSettingsForm key={template?.id ?? 'blank'} template={template} scrollGesture={scrollGesture} />
        <ScreenLink href="/settings/rooms" label="部屋の管理へ" dismissTo />
      </ScreenLayout>
    </GestureHandlerRootView>
  );
}
