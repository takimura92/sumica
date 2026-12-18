import RotateCcw from 'lucide-react-native/icons/rotate-ccw';
import RotateCw from 'lucide-react-native/icons/rotate-cw';
import ZoomIn from 'lucide-react-native/icons/zoom-in';
import ZoomOut from 'lucide-react-native/icons/zoom-out';
import { Suspense, useCallback, useState } from 'react';
import { Pressable, View } from 'react-native';
import { useCSSVariable } from 'uniwind';

import { RoomLoading3D } from '../../components/RoomLoading3D';
import { furnitureColors, type FurnitureColor } from '../furniture-catalog';
import { Room3DScene, type Room3DColors, type Room3DSceneProps } from './Room3DScene';
import { Canvas } from './three-canvas';

export type Room3DPreviewProps = Omit<Room3DSceneProps, 'colors' | 'angle' | 'zoom' | 'onReady'>;

const COLOR_KEYS = Object.keys(furnitureColors) as FurnitureColor[];
const INITIAL_ANGLE = Math.PI / 4;
const ROTATION_STEP = Math.PI / 4;
const MIN_ZOOM = 0.8;
const MAX_ZOOM = 1.6;

export default function Room3DCanvas(props: Room3DPreviewProps) {
  const [ready, setReady] = useState(false);
  const [angle, setAngle] = useState(INITIAL_ANGLE);
  const [zoom, setZoom] = useState(1);
  const onReady = useCallback(() => { setReady(true); }, []);
  const [surface, secondary, windowColor, danger, accent, ...furnitureSwatches] = useCSSVariable([
    '--color-surface', '--color-text-secondary', '--color-primary-light',
    '--color-danger', '--color-primary-dark', ...COLOR_KEYS.map(color => `--color-furniture-${color}`),
  ]);
  const colors: Room3DColors = {
    surface: String(surface), secondary: String(secondary),
    window: String(windowColor), danger: String(danger),
    furniture: Object.fromEntries(COLOR_KEYS.map((color, index) => [color, String(furnitureSwatches[index])])) as Record<FurnitureColor, string>,
  };
  const controls = [
    { label: '左に回転', Icon: RotateCcw, action: () => setAngle(value => value - ROTATION_STEP), disabled: false },
    { label: '右に回転', Icon: RotateCw, action: () => setAngle(value => value + ROTATION_STEP), disabled: false },
    { label: '縮小', Icon: ZoomOut, action: () => setZoom(value => Math.max(MIN_ZOOM, value - 0.2)), disabled: zoom <= MIN_ZOOM },
    { label: '拡大', Icon: ZoomIn, action: () => setZoom(value => Math.min(MAX_ZOOM, value + 0.2)), disabled: zoom >= MAX_ZOOM },
  ];

  return (
    <View className="w-full gap-1">
      <View className="relative aspect-square w-full overflow-hidden rounded-xl" accessibilityLabel="3Dの間取り">
        <Canvas orthographic frameloop="demand" camera={{ position: [8, 9, 8], near: 0.01, far: 1000 }}
          style={{ width: '100%', height: '100%' }}>
          <Suspense fallback={null}>
            <Room3DScene {...props} angle={angle} zoom={zoom} colors={colors} onReady={onReady} />
          </Suspense>
        </Canvas>
        {!ready && (
          <View className="absolute inset-0 items-center justify-center bg-surface">
            <RoomLoading3D />
          </View>
        )}
      </View>
      <View className="flex-row justify-center gap-2">
        {controls.map(({ label, Icon, action, disabled }) => (
          <Pressable key={label} accessibilityRole="button" accessibilityLabel={label}
            disabled={!ready || disabled} onPress={action}
            className="size-11 items-center justify-center rounded-xl border border-border active:bg-primary-light disabled:bg-button-disabled">
            <Icon size={19} color={String(disabled || !ready ? secondary : accent)} />
          </Pressable>
        ))}
      </View>
    </View>
  );
}
