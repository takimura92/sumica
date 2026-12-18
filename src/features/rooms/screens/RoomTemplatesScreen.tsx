import { router } from 'expo-router';
import { Image, Pressable, Text, View } from 'react-native';

import { ScreenLayout } from '../../../components/ScreenLayout';
import { ROOM_TEMPLATES } from '../room-templates';

export function RoomTemplatesScreen() {
  return (
    <ScreenLayout title="テンプレート選択" align="top" compact>
      <Text className="text-base text-text-secondary">近い間取りを選ぶと、登録前に形と家具の配置を編集できます。</Text>
      <View className="flex-row flex-wrap justify-between gap-y-3">
        {ROOM_TEMPLATES.map(template => (
          <Pressable key={template.id} accessibilityRole="button" accessibilityLabel={`${template.name}、約${template.areaTatami}畳を選ぶ`}
            onPress={() => router.replace({ pathname: '/rooms/new', params: { templateId: template.id } })}
            className="w-[48%] overflow-hidden rounded-xl border border-border bg-surface active:bg-primary-light">
            <Image source={template.preview} resizeMode="contain" className="w-full bg-background" style={{ aspectRatio: template.previewAspectRatio }} />
            <View className="gap-1 p-3">
              <Text className="text-sm font-semibold text-text-primary">{template.name}</Text>
              <Text className="text-xs text-text-secondary">約{template.areaTatami}畳</Text>
              <Text className="text-sm font-semibold text-primary-dark">この部屋を選ぶ</Text>
            </View>
          </Pressable>
        ))}
      </View>
      <Pressable accessibilityRole="button" onPress={() => router.replace('/rooms/new')}
        className="min-h-11 items-center justify-center rounded-xl border border-border bg-surface px-4 py-2 active:bg-primary-light">
        <Text className="text-base font-semibold text-primary-dark">一から部屋を作る</Text>
      </Pressable>
    </ScreenLayout>
  );
}
