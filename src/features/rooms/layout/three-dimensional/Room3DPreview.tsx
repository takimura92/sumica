import { Component, lazy, Suspense, type PropsWithChildren } from 'react';
import { Pressable, Text, View } from 'react-native';

import { RoomLoading3D } from '../../components/RoomLoading3D';
import type { Room3DPreviewProps } from './Room3DCanvas';

const Room3DCanvas = lazy(() => import('./Room3DCanvas'));

class PreviewBoundary extends Component<PropsWithChildren<{ onReturnTo2D: () => void }>, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <View className="min-h-56 items-center justify-center gap-3 px-3">
        <Text accessibilityRole="alert" className="text-center text-text-primary">3Dの間取りを表示できませんでした。</Text>
        <Pressable accessibilityRole="button" onPress={this.props.onReturnTo2D}
          className="min-h-11 justify-center rounded-xl bg-primary-light px-4">
          <Text className="font-semibold text-primary-dark">2D表示に戻る</Text>
        </Pressable>
      </View>
    );
  }
}

export function Room3DPreview({ onReturnTo2D, ...props }: Room3DPreviewProps & { onReturnTo2D: () => void }) {
  return (
    <PreviewBoundary onReturnTo2D={onReturnTo2D}>
      <Suspense fallback={<View className="aspect-square justify-center"><RoomLoading3D /></View>}>
        <Room3DCanvas {...props} />
      </Suspense>
    </PreviewBoundary>
  );
}
