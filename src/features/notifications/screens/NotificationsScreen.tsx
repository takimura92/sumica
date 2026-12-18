import { router, useFocusEffect } from 'expo-router';
import X from 'lucide-react-native/icons/x';
import { useCallback, useRef, type ComponentRef } from 'react';
import { Platform, Pressable, ScrollView, Text, View } from 'react-native';
import { useCSSVariable } from 'uniwind';

import { LoadingSpinner } from '../../../components/LoadingSpinner';
import { PrimaryButton } from '../../../components/PrimaryButton';
import { useNotificationInbox } from '../NotificationInbox';

const DATE_FORMAT = new Intl.DateTimeFormat('ja-JP', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Tokyo' });

export function NotificationsScreen() {
  const { items, loading, error, refresh, markRead } = useNotificationInbox();
  const textColor = String(useCSSVariable('--color-text-primary'));
  const dialog = useRef<ComponentRef<typeof View>>(null);

  useFocusEffect(useCallback(() => { refresh(); }, [refresh]));
  useFocusEffect(useCallback(() => { markRead(items); }, [items, markRead]));
  useFocusEffect(useCallback(() => {
    if (Platform.OS !== 'web' || !dialog.current) return;
    const element = dialog.current as unknown as HTMLElement;
    const previous = document.activeElement as HTMLElement | null;
    const focusable = () => [...element.querySelectorAll<HTMLElement>(
      'button:not([disabled]), a[href], [tabindex]:not([tabindex="-1"])',
    )].filter(item => item.getAttribute('aria-disabled') !== 'true' && item.getClientRects().length > 0);
    const focusFirst = () => focusable()[0]?.focus();
    focusFirst();
    function containFocus(event: FocusEvent) {
      if (event.target instanceof Node && !element.contains(event.target)) focusFirst();
    }
    function trapTab(event: KeyboardEvent) {
      if (event.key !== 'Tab') return;
      const controls = focusable();
      const first = controls[0];
      const last = controls[controls.length - 1];
      if (!first || !last) return;
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    }
    document.addEventListener('focusin', containFocus);
    document.addEventListener('keydown', trapTab);
    return () => {
      document.removeEventListener('focusin', containFocus);
      document.removeEventListener('keydown', trapTab);
      if (previous?.isConnected) previous.focus();
    };
  }, []));

  function close() {
    if (router.canGoBack()) router.back();
    else router.replace('/');
  }

  return (
    <View className="flex-1 items-center justify-center bg-text-primary/40 px-5 py-8">
      <Pressable accessibilityRole="button" accessibilityLabel="通知を閉じる" onPress={close} className="absolute inset-0" />
      <View ref={dialog} accessibilityViewIsModal role="dialog" aria-modal={true}
        accessibilityLabel="通知" className="max-h-[85%] w-full max-w-[28rem] gap-3 rounded-2xl bg-surface p-4">
        <View className="flex-row items-center justify-between">
          <Text accessibilityRole="header" className="text-xl font-bold text-text-primary">通知</Text>
          <Pressable accessibilityRole="button" accessibilityLabel="閉じる" onPress={close}
            className="size-11 items-center justify-center rounded-full active:bg-background">
            <X size={22} color={textColor} />
          </Pressable>
        </View>
        <ScrollView className="shrink" contentContainerClassName="gap-3" keyboardShouldPersistTaps="handled">
          {loading && !items.length && <LoadingSpinner label="通知を読み込んでいます" />}
          {error && !items.length && <>
            <Text accessibilityRole="alert" className="text-text-primary">通知を読み込めませんでした。</Text>
            <PrimaryButton label="再試行" onPress={refresh} />
          </>}
          {!loading && !error && !items.length && <Text className="py-4 text-text-secondary">通知はまだありません。</Text>}
          {items.map(item => (
            <View key={item.id} className="gap-2 rounded-xl border border-border bg-background p-3">
              <Text className="font-bold text-text-primary">{item.title}</Text>
              <Text className="text-sm text-text-primary">{item.body}</Text>
              <Text className="text-xs text-text-secondary">{DATE_FORMAT.format(new Date(item.scheduled_at))}</Text>
              {item.cleaning_target_id && (
                <PrimaryButton label="作業を記録する" onPress={() => router.replace({
                  pathname: '/cleaning/[targetId]/record', params: { targetId: item.cleaning_target_id! },
                })} />
              )}
            </View>
          ))}
        </ScrollView>
        <Pressable accessibilityRole="button" onPress={() => router.replace('/settings/notifications')}
          className="min-h-11 items-center justify-center rounded-xl border border-border">
          <Text className="font-semibold text-primary-dark">通知設定</Text>
        </Pressable>
      </View>
    </View>
  );
}
