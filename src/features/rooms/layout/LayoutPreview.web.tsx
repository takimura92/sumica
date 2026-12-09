import { LoadSkiaWeb } from '@shopify/react-native-skia/lib/module/web';
import { lazy, Suspense } from 'react';
import { Text } from 'react-native';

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

export default function LayoutPreview(props: RoomCanvasProps) {
  return (
    <Suspense fallback={<Text className="text-text-primary">プレビューを読み込み中です</Text>}>
      <RoomCanvas {...props} />
    </Suspense>
  );
}
