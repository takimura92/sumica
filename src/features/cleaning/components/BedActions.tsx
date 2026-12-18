import { router, useFocusEffect } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { Pressable, Text, View } from 'react-native';

import type { BedTarget } from '../bed-targets';
import { getOrCreatePillow } from '../cleaning-targets';

export function BedActions({ bed }: { bed: BedTarget }) {
  const [state, setState] = useState<'idle' | 'loading' | 'error'>('idle');
  const request = useRef<AbortController | null>(null);
  useFocusEffect(useCallback(() => {
    setState('idle');
    return () => {
      request.current?.abort();
      request.current = null;
    };
  }, []));

  async function openPillow() {
    if (request.current) return;
    const controller = new AbortController();
    request.current = controller;
    setState('loading');
    try {
      const targetId = await getOrCreatePillow(bed, controller.signal);
      if (controller.signal.aborted) return;
      setState('idle');
      router.push({ pathname: '/cleaning/[targetId]/record', params: { targetId, activity: 'washing', from: 'bed' } });
    } catch {
      if (!controller.signal.aborted) setState('error');
    } finally {
      if (request.current === controller) request.current = null;
    }
  }
  return (
    <View className="gap-2">
      <Pressable accessibilityRole="button" disabled={state === 'loading'} onPress={() => void openPillow()}
        className="min-h-11 items-center justify-center rounded-xl border border-border px-3">
        <Text className="font-semibold text-primary-dark">{state === 'loading' ? '確認中…' : '枕を記録する'}</Text>
      </Pressable>
      {state === 'error' && <Text className="text-text-primary">枕の記録を開けませんでした。もう一度お試しください。</Text>}
    </View>
  );
}
