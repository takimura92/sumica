import { Image, Text, View } from 'react-native';

const PREVIEW = require('../../../../assets/room-loading-3d.png');

export function RoomLoading3D() {
  return (
    <View accessible accessibilityRole="progressbar" accessibilityLabel="3Dの部屋を読み込んでいます"
      accessibilityState={{ busy: true }} className="w-full items-center justify-center gap-2 px-3 py-4">
      <Image accessible={false} source={PREVIEW} resizeMode="contain" className="aspect-square w-full max-w-44" />
      <Text className="text-sm text-text-secondary">3Dの部屋を読み込んでいます</Text>
    </View>
  );
}
