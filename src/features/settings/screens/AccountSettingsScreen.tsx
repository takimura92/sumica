import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, Text, View } from 'react-native';

import { LoadingSpinner } from '../../../components/LoadingSpinner';
import { ScreenLayout } from '../../../components/ScreenLayout';
import { ScreenLink } from '../../../components/ScreenLink';
import { useAuth } from '../../auth/AuthProvider';
import { getRegion, getSavedRegionId, regionDisplayName } from '../../environment/regions';

function ProfileRegion({ userId }: { userId: string }) {
  const [label, setLabel] = useState<string>();
  useFocusEffect(useCallback(() => {
    let active = true;
    setLabel(undefined);
    async function load() {
      const id = await getSavedRegionId(userId);
      if (!id) return '未設定';
      const region = await getRegion(id);
      return region ? region.prefecture + regionDisplayName(region) : '登録地域が見つかりません';
    }
    void load().then(value => {
      if (active) setLabel(value);
    }).catch(() => {
      if (active) setLabel('地域を読み込めませんでした');
    });
    return () => { active = false; };
  }, [userId]));

  return (
    <View className="gap-2 rounded-2xl border border-border bg-surface p-4">
      <Text className="text-base font-semibold text-text-primary">登録地域</Text>
      {label ? <Text className="text-base text-text-primary">{label}</Text>
        : <LoadingSpinner label="地域を確認しています" />}
      <ScreenLink href="/settings/region" label="地域設定" />
    </View>
  );
}

export function AccountSettingsScreen() {
  const { session, isLoading, hasRestoreError, retrySession } = useAuth();

  return (
    <ScreenLayout title="プロフィール" align="top">
      <View className="gap-2 rounded-2xl border border-border bg-surface p-4">
        <Text className="text-base font-semibold text-text-primary">ログイン状態</Text>
        {isLoading ? (
          <LoadingSpinner label="アカウントを確認しています" />
        ) : hasRestoreError ? (
          <>
            <Text accessibilityRole="alert" className="text-text-primary">
              保存済みのログイン状態を復元できませんでした。
            </Text>
            <Pressable
              accessibilityRole="button"
              className="min-h-12 items-center justify-center rounded-xl bg-primary-light px-4 py-3"
              onPress={retrySession}
            >
              <Text className="font-medium text-primary-dark">再試行する</Text>
            </Pressable>
          </>
        ) : session ? (
          <Text className="text-base text-text-primary">{session.user.email ?? 'ログイン済み'}</Text>
        ) : (
          <>
            <Text className="text-text-secondary">未ログイン</Text>
            <Text className="text-text-secondary">ログイン・新規登録機能は準備中です。</Text>
          </>
        )}
      </View>
      {session && <ProfileRegion userId={session.user.id} />}
      <ScreenLink href="/settings" label="設定へ戻る" dismissTo />
    </ScreenLayout>
  );
}
