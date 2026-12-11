import { useEffect, useRef } from 'react';
import { View, type DimensionValue } from 'react-native';

export function OpeningDragHandle({ label, left, top, onTap, onDrag, onFinish }: {
  label: string;
  left: DimensionValue;
  top: DimensionValue;
  onTap: () => void;
  onDrag: (dx: number, dy: number) => void;
  onFinish: (commit: boolean) => void;
}) {
  const gesture = useRef<{ x: number; y: number; dragging: boolean; moved: boolean; timer: ReturnType<typeof setTimeout> } | null>(null);

  useEffect(() => () => {
    if (gesture.current) clearTimeout(gesture.current.timer);
  }, []);

  function finish(commit: boolean) {
    const current = gesture.current;
    if (!current) return;
    clearTimeout(current.timer);
    gesture.current = null;
    if (current.dragging) onFinish(commit);
    else if (commit && !current.moved) onTap();
  }

  return (
    <View accessible accessibilityRole="button" accessibilityLabel={label} accessibilityHint="長押ししてドラッグすると位置を変更できます"
      accessibilityActions={[{ name: 'activate' }]} onAccessibilityAction={onTap}
      className="absolute size-11 touch-none" style={{ left, top, marginLeft: -22, marginTop: -22 }}
      onStartShouldSetResponder={() => true}
      onResponderTerminationRequest={() => !gesture.current?.dragging}
      onResponderGrant={({ nativeEvent }) => {
        const timer = setTimeout(() => {
          if (!gesture.current) return;
          gesture.current.dragging = true;
          onDrag(0, 0);
        }, 350);
        gesture.current = { x: nativeEvent.pageX, y: nativeEvent.pageY, timer, dragging: false, moved: false };
        return true;
      }}
      onResponderMove={({ nativeEvent }) => {
        const current = gesture.current;
        if (!current) return;
        const dx = nativeEvent.pageX - current.x;
        const dy = nativeEvent.pageY - current.y;
        if (current.dragging) onDrag(dx, dy);
        else if (Math.hypot(dx, dy) > 10) {
          clearTimeout(current.timer);
          current.moved = true;
        }
      }}
      onResponderRelease={() => finish(true)} onResponderTerminate={() => finish(false)} />
  );
}
