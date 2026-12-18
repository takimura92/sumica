import { useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { Platform, Text, View } from 'react-native';
import { GestureHandlerRootView, useNativeGesture } from 'react-native-gesture-handler';

import { LoadingSpinner } from '../../../components/LoadingSpinner';
import { PrimaryButton } from '../../../components/PrimaryButton';
import { useAuth } from '../../auth/AuthProvider';
import { loadPendingTemplateRoom } from '../pending-template-room';
import type { TemplateRoomRequest } from '../template-room-request';
import { ScreenLayout } from '../../../components/ScreenLayout';
import { ScreenLink } from '../../../components/ScreenLink';
import { RoomSettingsForm } from '../components/RoomSettingsForm';
import { getRoomTemplate } from '../room-templates';

export function CreateRoomScreen() {
  const { session } = useAuth();
  const { templateId } = useLocalSearchParams<{ templateId?: string }>();
  return <CreateRoomForm key={JSON.stringify([session?.user.id, templateId])} ownerId={session?.user.id} templateId={templateId} />;
}

function CreateRoomForm({ ownerId, templateId }: { ownerId?: string; templateId?: string }) {
  const [pending, setPending] = useState<TemplateRoomRequest | null | 'failed'>();
  const [saving, setSaving] = useState(false);
  const savingRef = useRef(false);
  const [checking, setChecking] = useState(true);
  const [separateRoom, setSeparateRoom] = useState(false);
  const [pendingLocked, setPendingLocked] = useState(false);
  const pendingLockedRef = useRef(false);
  const [completed, setCompleted] = useState(false);
  const completedRef = useRef(false);
  const [attempt, setAttempt] = useState(0);
  const template = separateRoom ? undefined : getRoomTemplate(pending && pending !== 'failed' ? pending.templateId : templateId);
  const updateSaving = useCallback((value: boolean) => {
    savingRef.current = value;
    setSaving(value);
  }, []);

  const updatePendingLocked = useCallback((value: boolean) => {
    pendingLockedRef.current = value;
    setPendingLocked(value);
  }, []);
  const markCompleted = useCallback(() => {
    completedRef.current = true;
    setCompleted(true);
  }, []);

  useFocusEffect(useCallback(() => {
    if (!ownerId || savingRef.current || pendingLockedRef.current || completedRef.current) return;
    let active = true;
    setChecking(true);
    void loadPendingTemplateRoom(ownerId).then(request => {
      if (active && !savingRef.current) {
        setPending(request);
        updatePendingLocked(!!request);
      }
      if (active) setChecking(false);
    }, () => {
      if (active && !savingRef.current) setPending('failed');
      if (active) setChecking(false);
    });
    return () => { active = false; };
    // Incrementing attempt explicitly restarts the focused read.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ownerId, attempt, updatePendingLocked]));
  const nativeScrollGesture = useNativeGesture({});
  const scrollGesture = Platform.OS === 'web' ? undefined : nativeScrollGesture;
  return (
    <GestureHandlerRootView className="flex-1">
      <ScreenLayout title="部屋登録" align="top" keyboardShouldPersistTaps="handled" scrollGesture={scrollGesture}>
        <ScreenLink href="/rooms/templates" label="似ている部屋から作成" tutorialTarget="room-template" disabled={completed || saving || checking || pendingLocked || separateRoom || pending === undefined || pending === 'failed'} />
        {templateId && !template && !separateRoom && <Text accessibilityRole="alert" className="rounded-xl bg-danger-light p-3 text-text-primary">テンプレートが見つかりません。一から部屋を作成できます。</Text>}
        {(pending === 'failed' || pendingLocked) && !completed && !checking && !saving && !separateRoom && (
          <View className="gap-2">
            <Text className="text-sm text-text-primary">未確認の登録を残したまま、別の通常の部屋を登録できます。</Text>
            <PrimaryButton label="別の部屋を一から作る" onPress={() => setSeparateRoom(true)} />
          </View>
        )}
        {checking && pending !== undefined && <LoadingSpinner label="未確認の登録を確認しています" />}
        <View className={checking && pending !== undefined ? 'hidden' : 'gap-4'}>
          {separateRoom ? (
            <RoomSettingsForm key="separate-room" ownerId={ownerId} checkingPending={checking}
              onCreated={markCompleted} onSavingChange={updateSaving} scrollGesture={scrollGesture} />
          ) : pending === undefined ? <LoadingSpinner label="未確認の登録を確認しています" /> : pending === 'failed' ? (
            <>
              <Text accessibilityRole="alert" className="text-text-primary">未確認の登録を確認できませんでした。</Text>
              <PrimaryButton label="再読み込み" onPress={() => setAttempt(value => value + 1)} />
            </>
          ) : (
            <RoomSettingsForm key={pending?.requestId ?? template?.id ?? 'blank'} template={template} ownerId={ownerId}
              initialPending={pending ?? undefined} checkingPending={checking} onPendingChange={updatePendingLocked} onCreated={markCompleted} onSavingChange={updateSaving} scrollGesture={scrollGesture} />
          )}
        </View>
        <ScreenLink href="/settings/rooms" label="部屋の管理へ" dismissTo disabled={saving} />
      </ScreenLayout>
    </GestureHandlerRootView>
  );
}
