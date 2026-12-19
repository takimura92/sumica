import ChevronDown from 'lucide-react-native/icons/chevron-down';
import ChevronUp from 'lucide-react-native/icons/chevron-up';
import { useEffect, useRef, useState, type ComponentRef } from 'react';
import { Modal, Pressable, ScrollView, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useCSSVariable } from 'uniwind';

import { PrimaryButton } from '../../../components/PrimaryButton';
import type { TutorialStep, TutorialTarget } from '../tutorial-steps';
import type { TutorialTargets } from '../tutorial-targets';

type Rect = { x: number; y: number; width: number; height: number };
type Highlight = { target: TutorialTarget; rect: Rect };
type Presentation = { index: number; width: number; height: number; overview: boolean; highlight: Highlight | null };

type TutorialModalProps = {
  step: TutorialStep;
  index: number;
  total: number;
  targets: TutorialTargets;
  path: string;
  saving: boolean;
  error: boolean;
  onPrevious: () => void;
  onNext: () => void;
  onRetry: () => void;
  onClose: () => void;
};

const GAP = 16;
const PADDING = 5;
const TRANSITION_SETTLE_MS = 350;
const LAYOUT_SETTLE_MS = 80;
const FALLBACK_WAIT_MS = 900;
const MEASUREMENT_TIMEOUT_MS = 1400;

export function TutorialModal({ step, index, total, targets, path, saving, error, onPrevious, onNext, onRetry, onClose }: TutorialModalProps) {
  const root = useRef<ComponentRef<typeof View>>(null);
  const [size, setSize] = useState({ width: 0, height: 0 });
  const [presentation, setPresentation] = useState<Presentation | null>(null);
  const [failedNavigation, setFailedNavigation] = useState<number | null>(null);
  const insets = useSafeAreaInsets();
  const accent = String(useCSSVariable('--color-primary-dark'));
  const overview = step.targets.length === 0;

  useEffect(() => {
    if (path === step.href) return;
    const timeout = setTimeout(() => setFailedNavigation(index), 1500);
    return () => clearTimeout(timeout);
  }, [index, path, step.href]);

  useEffect(() => {
    if (path !== step.href || !size.width || !size.height) return;
    let active = true;
    let sequence = 0;
    let transitionSettled = false;
    let allowFallback = false;
    let selectedTarget: TutorialTarget | null | undefined;
    let frame: number | undefined;
    let layoutTimer: ReturnType<typeof setTimeout> | undefined;
    const scrollAttempts = new Map<string, number>();

    function publish(highlight: Highlight | null) {
      if (selectedTarget === undefined) setFailedNavigation(null);
      // Preserve the chosen target when it is temporarily absent during a refresh.
      selectedTarget = highlight?.target ?? selectedTarget ?? null;
      setPresentation(current => {
        if (current?.index === index && current.width === size.width && current.height === size.height) {
          if (!current.highlight && !highlight) return current;
          const previous = current.highlight;
          if (previous && highlight && previous.target.id === highlight.target.id
            && Object.keys(highlight.rect).every(key => Math.abs(highlight.rect[key as keyof Rect] - previous.rect[key as keyof Rect]) < 1)) return current;
        }
        return { index, width: size.width, height: size.height, overview, highlight };
      });
    }

    function schedule() {
      if (!active || !transitionSettled || selectedTarget === null) return;
      sequence += 1;
      clearTimeout(layoutTimer);
      if (frame !== undefined) cancelAnimationFrame(frame);
      layoutTimer = setTimeout(() => {
        frame = requestAnimationFrame(() => {
          frame = undefined;
          scan();
        });
      }, LAYOUT_SETTLE_MS);
    }

    function scan() {
      if (!active || selectedTarget === null) return;
      const request = ++sequence;
      root.current?.measureInWindow((rootX, rootY) => {
        function find(candidateIndex: number) {
          if (!active || request !== sequence) return;
          const candidates = selectedTarget ? [selectedTarget] : step.targets;
          const target = candidates[candidateIndex];
          if (!target) {
            if (selectedTarget || allowFallback) publish(null);
            return;
          }
          const anchor = targets.get(target.id);
          if (!anchor) {
            find(candidateIndex + 1);
            return;
          }
          anchor.view.measureInWindow((x, y, width, height) => {
            if (!active || request !== sequence) return;
            const left = x - rootX;
            const top = y - rootY;
            if (width > 0 && height > 0 && (top < insets.top || top + height > size.height - insets.bottom) && anchor.scrollBy && (scrollAttempts.get(target.id) ?? 0) < 2) {
              scrollAttempts.set(target.id, (scrollAttempts.get(target.id) ?? 0) + 1);
              anchor.scrollBy(top + height / 2 - size.height / 2);
              schedule();
              return;
            }
            if (width <= 0 || height <= 0 || left < -1 || top < -1 || left + width > size.width + 1 || top + height > size.height + 1) {
              find(candidateIndex + 1);
              return;
            }
            const rect = {
              x: Math.max(0, left - PADDING),
              y: Math.max(0, top - PADDING),
              width: Math.min(size.width, left + width + PADDING) - Math.max(0, left - PADDING),
              height: Math.min(size.height, top + height + PADDING) - Math.max(0, top - PADDING),
            };
            if (candidateIndex === 0 || allowFallback) publish({ target, rect });
          });
        }
        find(0);
      });
    }

    const unsubscribe = targets.subscribe(id => {
      if (!id || step.targets.some(target => target.id === id)) schedule();
    });
    // A layout event may occur before native navigation finishes moving the screen.
    const transitionTimer = setTimeout(() => {
      transitionSettled = true;
      if (overview) publish(null);
      else schedule();
    }, TRANSITION_SETTLE_MS);
    // Prefer the actual control when its data loads, then keep the chosen target stable.
    const fallbackTimer = setTimeout(() => {
      allowFallback = true;
      if (selectedTarget === undefined) schedule();
    }, FALLBACK_WAIT_MS);
    const measurementTimeout = setTimeout(() => {
      if (selectedTarget !== undefined) return;
      sequence += 1;
      publish(null);
    }, MEASUREMENT_TIMEOUT_MS);
    return () => {
      active = false;
      unsubscribe();
      clearTimeout(transitionTimer);
      clearTimeout(fallbackTimer);
      clearTimeout(measurementTimeout);
      clearTimeout(layoutTimer);
      if (frame !== undefined) cancelAnimationFrame(frame);
    };
  }, [index, insets.bottom, insets.top, overview, path, size.height, size.width, step, targets]);

  const ready = presentation?.index === index && path === step.href
    && presentation.width === size.width && presentation.height === size.height;
  const navigationFailed = failedNavigation === index && path !== step.href;
  const lightBackdrop = ready ? overview : presentation?.overview ?? overview;
  const highlight = ready ? presentation.highlight : null;
  const rect = highlight?.rect;
  const target = highlight?.target;
  const safeTop = insets.top + GAP;
  const safeBottom = size.height - insets.bottom - GAP;
  const spaceAbove = rect ? rect.y - safeTop - GAP : 0;
  const spaceBelow = rect ? safeBottom - rect.y - rect.height - GAP : 0;
  const below = spaceBelow >= spaceAbove;
  const cardWidth = Math.min(380, Math.max(0, size.width - 32));
  const cardLeft = (size.width - cardWidth) / 2;
  const cardHeight = rect ? Math.max(0, below ? spaceBelow : spaceAbove) : Math.max(0, safeBottom - safeTop);
  const canSpotlight = !!rect && cardHeight >= 130;
  const cardPosition = canSpotlight && rect
    ? below ? { top: rect.y + rect.height + GAP } : { bottom: size.height - rect.y + GAP }
    : overview ? { bottom: insets.bottom + GAP } : { top: safeTop, bottom: insets.bottom + GAP, justifyContent: 'center' as const };
  const Arrow = below ? ChevronUp : ChevronDown;

  return (
    <Modal transparent visible animationType="none" onRequestClose={onClose} statusBarTranslucent navigationBarTranslucent>
      <View ref={root} collapsable={false} className="flex-1" onLayout={({ nativeEvent: { layout } }) => {
        setSize(current => current.width === layout.width && current.height === layout.height ? current : { width: layout.width, height: layout.height });
      }}>
        {canSpotlight && rect ? (
          <>
            <View pointerEvents="none" className="absolute bg-text-primary/75" style={{ top: 0, left: 0, right: 0, height: rect.y }} />
            <View pointerEvents="none" className="absolute bg-text-primary/75" style={{ top: rect.y + rect.height, left: 0, right: 0, bottom: 0 }} />
            <View pointerEvents="none" className="absolute bg-text-primary/75" style={{ top: rect.y, left: 0, width: rect.x, height: rect.height }} />
            <View pointerEvents="none" className="absolute bg-text-primary/75" style={{ top: rect.y, left: rect.x + rect.width, right: 0, height: rect.height }} />
            <View className="absolute rounded-xl border-2 border-primary" pointerEvents="none" style={{ left: rect.x, top: rect.y, width: rect.width, height: rect.height }} />
            {target?.tapToNext && <Pressable accessibilityRole="button" accessibilityLabel={step.title} disabled={saving} onPress={onNext} className="absolute" style={{ left: rect.x, top: rect.y, width: rect.width, height: rect.height }} />}
            <View pointerEvents="none" className="absolute items-center justify-center rounded-full bg-surface" style={{ left: rect.x + rect.width / 2 - 10, top: below ? rect.y + rect.height + 1 : rect.y - GAP - 5, width: 20, height: 20 }}>
              <Arrow size={19} color={accent} />
            </View>
          </>
        ) : <View pointerEvents="none" className={lightBackdrop ? 'absolute inset-0 bg-text-primary/30' : 'absolute inset-0 bg-text-primary/75'} />}
        {size.width > 0 && (ready || navigationFailed) && (
          <View className="absolute" style={{ width: cardWidth, left: cardLeft, ...cardPosition }} pointerEvents="box-none">
            <ScrollView
              style={{ maxHeight: canSpotlight ? cardHeight : Math.max(0, safeBottom - safeTop) }}
              className="grow-0 rounded-2xl bg-surface"
              contentContainerClassName="gap-2 px-4 pb-3 pt-2"
              accessibilityViewIsModal
            >
              <View className="flex-row items-center justify-between">
                <Text className="text-xs font-semibold text-primary-dark">使い方ガイド {index + 1}/{total}</Text>
                <Pressable accessibilityRole="button" disabled={saving} onPress={onClose} className="min-h-11 justify-center px-2">
                  <Text className="text-sm text-text-secondary">{error ? '今回は閉じる' : 'あとで見る'}</Text>
                </Pressable>
              </View>
              <Text accessibilityRole="header" className="text-lg font-bold text-text-primary">{step.title}</Text>
              <Text className="text-sm leading-5 text-text-secondary">{navigationFailed ? '画面を開けませんでした。もう一度お試しください。' : (canSpotlight && target?.explanation) || step.description}</Text>
              {error && <Text accessibilityRole="alert" className="text-sm text-danger-dark">ガイドの終了を保存できませんでした。今回は閉じることもできます。</Text>}
              <View className="flex-row items-center gap-3">
                <Pressable accessibilityRole="button" disabled={index === 0 || saving} onPress={onPrevious} className="min-h-11 justify-center px-3">
                  <Text className={index === 0 ? 'font-semibold text-text-disabled' : 'font-semibold text-primary-dark'}>戻る</Text>
                </Pressable>
                <View className="flex-1">
                  <PrimaryButton label={navigationFailed ? '再試行' : index === total - 1 ? 'ホームへ' : '次へ'} busy={saving} onPress={navigationFailed ? onRetry : onNext} />
                </View>
              </View>
            </ScrollView>
          </View>
        )}
      </View>
    </Modal>
  );
}
