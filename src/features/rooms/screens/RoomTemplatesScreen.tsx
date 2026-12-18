import { router } from 'expo-router';
import { Pressable, Text, View } from 'react-native';

import { ScreenLayout } from '../../../components/ScreenLayout';
import { RoomOutlinePreview } from '../layout/RoomOutlinePreview';
import { ROOM_TEMPLATES, templateFurniture, templateOpenings, templateVertices } from '../room-templates';

export function RoomTemplatesScreen() {
  return (
    <ScreenLayout title="テンプレート選択" align="top" compact>
      <Text className="text-base text-text-secondary">自分の部屋に近いレイアウトを選んで、かんたんに登録できます</Text>
      <View className="flex-row flex-wrap justify-between gap-y-3">
        {ROOM_TEMPLATES.map((template, index) => (
          <Pressable key={template.id} accessibilityRole="button" accessibilityLabel={`テンプレート${index + 1}、約${template.areaTatami}畳を選ぶ`}
            onPress={() => router.replace({ pathname: '/rooms/new', params: { templateId: template.id } })}
            className="w-[48%] overflow-hidden rounded-xl border border-border bg-surface active:bg-primary-light">
            <RoomOutlinePreview floorMaterial={template.floorMaterial} vertices={templateVertices(template)}
              openings={templateOpenings(template)} furniture={templateFurniture(template)} />
            <View className="gap-1 p-3">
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
