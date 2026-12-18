import { supabase } from '../../lib/supabase';

export type NotificationItem = {
  id: string;
  cleaning_target_id: string | null;
  title: string;
  body: string;
  scheduled_at: string;
  status: string;
};

function notificationClient() {
  if (!supabase) throw new Error('Supabase is not configured.');
  return supabase;
}

export async function getReminderEnabled(profileId: string, signal: AbortSignal): Promise<boolean> {
  const { data, error } = await notificationClient().from('notification_settings')
    .select('enabled').eq('profile_id', profileId).eq('notification_type', 'cleaning_reminder')
    .is('cleaning_target_id', null).order('updated_at', { ascending: false })
    .order('id').limit(1).abortSignal(signal).maybeSingle();
  if (error) throw error;
  return data?.enabled ?? false;
}

export async function setReminderEnabled(profileId: string, enabled: boolean) {
  const { error } = await notificationClient().rpc('set_cleaning_reminder_for_owner', { p_expected_owner: profileId, p_enabled: enabled });
  if (error) throw error;
  if (enabled) return true;
  return waitForNotificationDelivery(async () => {
    const { data, error: pendingError } = await notificationClient().rpc('cleaning_reminder_delivery_pending', {
      p_expected_owner: profileId,
    });
    if (pendingError) throw pendingError;
    return data === true;
  });
}

export async function waitForNotificationDelivery(isPending: () => Promise<boolean>) {
  const deadline = Date.now() + 30_000;
  try {
    while (Date.now() < deadline) {
      if (!await isPending()) return true;
      await new Promise(resolve => setTimeout(resolve, 750));
    }
  } catch {
    // The setting or registration change is already committed; confirmation can be retried.
  }
  return false;
}

export async function listNotifications(signal: AbortSignal): Promise<NotificationItem[]> {
  const { data, error } = await notificationClient().from('notifications')
    .select('id,cleaning_target_id,title,body,scheduled_at,status')
    .lte('scheduled_at', new Date().toISOString()).eq('inbox_visible', true)
    .order('scheduled_at', { ascending: false }).order('id').limit(100).abortSignal(signal);
  if (error) throw error;
  return data;
}
