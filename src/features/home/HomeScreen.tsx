import { Text, View } from 'react-native';

export function HomeScreen() {
  return (
    <View className="flex-1 items-center justify-center bg-white px-6">
      <Text accessibilityRole="header" className="text-3xl font-semibold text-slate-900">
        sumica
      </Text>
    </View>
  );
}
