import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';

import type { BedTarget } from '../bed-targets';
import { getOrCreatePillow } from '../cleaning-targets';

export function BedActions({ bed }: { bed: BedTarget }) {
  const [state, setState] = useState<'idle' | 'loading' | 'error'>('idle');
  async function openPillow() {
    if (state === 'loading') return;
    setState('loading');
    try {
      const targetId = await getOrCreatePillow(bed);
      setState('idle');
      router.push({ pathname: '/cleaning/[targetId]/record', params: { targetId, activity: 'washing', from: 'bed' } });
    } catch {
      setState('error');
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
