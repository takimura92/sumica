import { LoadSkiaWeb } from '@shopify/react-native-skia/lib/module/web';
import { Component, lazy, Suspense, type PropsWithChildren } from 'react';
import { Pressable, Text, View } from 'react-native';

import { RoomLoading2D } from '../components/RoomLoading2D';
import type { RoomCanvasProps } from './RoomCanvas';

declare function __prefetchImport(path: string): void;

const RoomCanvas = lazy(async () => {
  // Metro can fetch the bundle now. Skia still needs CanvasKit before evaluation.
  __prefetchImport('./RoomCanvas');
  await LoadSkiaWeb({
    locateFile: file => `https://cdn.jsdelivr.net/npm/canvaskit-wasm@0.41.0/bin/full/${file}`,
  });
  return import('./RoomCanvas');
});

class PreviewErrorBoundary extends Component<PropsWithChildren, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  render() {
    if (!this.state.failed) return this.props.children;

    return (
      <View className="items-start gap-3 rounded-xl border border-border bg-surface p-4">
        <Text accessibilityRole="alert" className="text-text-primary">
          間取りを読み込めませんでした。ページを再読み込みすると編集中の配置はリセットされます。
        </Text>
        <Pressable
          accessibilityRole="button"
          className="min-h-12 justify-center rounded-xl bg-primary-light px-4"
          onPress={() => window.location.reload()}
        >
          <Text className="font-semibold text-primary-dark">ページを再読み込み</Text>
        </Pressable>
      </View>
    );
  }
}

export default function LayoutPreview(props: RoomCanvasProps) {
  return (
    <PreviewErrorBoundary>
      <Suspense fallback={
        <View className="aspect-square w-full items-center justify-center">
          <RoomLoading2D floorMaterial={props.floorMaterial} />
        </View>
      }>
        <RoomCanvas {...props} />
      </Suspense>
    </PreviewErrorBoundary>
  );
}
