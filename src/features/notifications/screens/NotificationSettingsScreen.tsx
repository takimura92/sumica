import { useFocusEffect } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { Platform, Switch, Text, View } from 'react-native';
import { useCSSVariable } from 'uniwind';

import { LoadingSpinner } from '../../../components/LoadingSpinner';
import { PrimaryButton } from '../../../components/PrimaryButton';
import { ScreenLayout } from '../../../components/ScreenLayout';
import { ScreenLink } from '../../../components/ScreenLink';
import { useAuth } from '../../auth/AuthProvider';
import { getReminderEnabled, setReminderEnabled } from '../notification-data';
import { registerPushDevice, type PushDeviceStatus } from '../push-device';

export function NotificationSettingsScreen() {
  const { session } = useAuth();
  const profileId = session?.user.id;
  const switchOnColor = String(useCSSVariable('--color-button-primary'));
  const switchOffColor = String(useCSSVariable('--color-button-disabled'));
  const switchThumbColor = String(useCSSVariable('--color-surface'));
  const [enabled, setEnabled] = useState<boolean | 'loading' | 'error'>('loading');
  const [deviceStatus, setDeviceStatus] = useState<PushDeviceStatus>('idle');
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');
  const busy = useRef(false);
  const request = useRef<AbortController | null>(null);

  const loadSettings = useCallback(() => {
    request.current?.abort();
    if (!profileId) return;
    const controller = new AbortController();
    request.current = controller;
    setEnabled('loading');
    void getReminderEnabled(controller.signal).then(value => {
      if (!controller.signal.aborted) setEnabled(value);
    }, () => {
      if (!controller.signal.aborted) setEnabled('error');
    });
    void registerPushDevice(profileId).then(status => {
      if (!controller.signal.aborted) setDeviceStatus(status);
    });
  }, [profileId]);

  useFocusEffect(useCallback(() => {
    loadSettings();
    return () => request.current?.abort();
  }, [loadSettings]));

  async function changeEnabled(next: boolean) {
    if (!profileId || busy.current) return;
    busy.current = true;
    setSaving(true);
    setMessage('');
    try {
      if (next) {
        const status = await registerPushDevice(profileId, true);
        setDeviceStatus(status);
        if (status === 'permission_required' || status === 'error' || status === 'idle') {
          setMessage('端末の通知許可と接続を確認して、もう一度お試しください。');
          return;
        }
      }
      await setReminderEnabled(next);
      setEnabled(next);
    } catch {
      setMessage('通知設定を保存できませんでした。もう一度お試しください。');
    } finally {
      busy.current = false;
      setSaving(false);
    }
  }

  return (
    <ScreenLayout title="通知設定" align="top" compact>
      <View className="gap-3 rounded-xl border border-border bg-surface p-4">
        <Text className="text-lg font-bold text-text-primary">掃除のリマインダー</Text>
        <Text className="text-text-primary">14日間掃除されていない清掃対象を毎日17時（日本時間）に確認し、通知します。</Text>
        {enabled === 'loading' && <LoadingSpinner label="通知設定を読み込んでいます" />}
        {enabled === 'error' && <>
          <Text accessibilityRole="alert" className="text-text-primary">通知設定を読み込めませんでした。</Text>
          <PrimaryButton label="再試行" onPress={loadSettings} />
        </>}
        {typeof enabled === 'boolean' && <>
          <View className="min-h-12 flex-row items-center justify-between gap-3">
            <Text accessibilityLiveRegion="polite" className="font-bold text-text-primary">
              {enabled ? '通知オン' : '通知オフ'}
            </Text>
            <Switch accessibilityLabel="掃除のリマインダー通知" accessibilityState={{ busy: saving }}
              value={enabled} disabled={saving}
              trackColor={{ false: switchOffColor, true: switchOnColor }}
              ios_backgroundColor={switchOffColor} thumbColor={switchThumbColor}
              {...(Platform.OS === 'web' ? { activeThumbColor: switchThumbColor } : {})}
              onValueChange={next => void changeEnabled(next)} />
          </View>
          {enabled && deviceStatus === 'permission_required' && (
            <PrimaryButton label="端末の通知を許可する" busy={saving} onPress={() => void changeEnabled(true)} />
          )}
        </>}
        {!!message && <Text accessibilityRole="alert" className="text-text-primary">{message}</Text>}
      </View>
      <ScreenLink href="/notifications" label="通知一覧へ" disabled={saving} />
      <ScreenLink href="/settings" label="設定へ戻る" dismissTo disabled={saving} />
    </ScreenLayout>
  );
}
