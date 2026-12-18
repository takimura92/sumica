import { useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Platform, Text } from 'react-native';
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
  const [pendingLocked, setPendingLocked] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const template = getRoomTemplate(pending && pending !== 'failed' ? pending.templateId : templateId);
  useEffect(() => {
    let active = true;
    if (!ownerId) return;
    void loadPendingTemplateRoom(ownerId).then(request => {
      if (active) { setPending(request); setPendingLocked(!!request); }
    }, () => { if (active) setPending('failed'); });
    return () => { active = false; };
  }, [ownerId, attempt]);
  const nativeScrollGesture = useNativeGesture({});
  const scrollGesture = Platform.OS === 'web' ? undefined : nativeScrollGesture;
  return (
    <GestureHandlerRootView className="flex-1">
      <ScreenLayout title="部屋登録" align="top" keyboardShouldPersistTaps="handled" scrollGesture={scrollGesture}>
        <ScreenLink href="/rooms/templates" label="似ている部屋から作成" disabled={saving || pendingLocked || pending === undefined || pending === 'failed'} />
        {templateId && !template && <Text accessibilityRole="alert" className="rounded-xl bg-danger-light p-3 text-text-primary">テンプレートが見つかりません。一から部屋を作成できます。</Text>}
        {pending === undefined ? <LoadingSpinner label="未確認の登録を確認しています" /> : pending === 'failed' ? (
          <>
            <Text accessibilityRole="alert" className="text-text-primary">未確認の登録を確認できませんでした。</Text>
            <PrimaryButton label="再読み込み" onPress={() => setAttempt(value => value + 1)} />
          </>
        ) : (
          <RoomSettingsForm key={pending?.requestId ?? template?.id ?? 'blank'} template={template} ownerId={ownerId}
            initialPending={pending ?? undefined} onPendingChange={setPendingLocked} onSavingChange={setSaving} scrollGesture={scrollGesture} />
        )}
        <ScreenLink href="/settings/rooms" label="部屋の管理へ" dismissTo disabled={saving} />
      </ScreenLayout>
    </GestureHandlerRootView>
  );
}
