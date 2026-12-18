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

export async function getReminderEnabled(signal: AbortSignal): Promise<boolean> {
  const { data, error } = await notificationClient().from('notification_settings')
    .select('enabled').eq('notification_type', 'cleaning_reminder')
    .is('cleaning_target_id', null).order('updated_at', { ascending: false })
    .order('id').limit(1).abortSignal(signal).maybeSingle();
  if (error) throw error;
  return data?.enabled ?? false;
}

export async function setReminderEnabled(enabled: boolean) {
  const { error } = await notificationClient().rpc('set_cleaning_reminder_enabled', { p_enabled: enabled });
  if (error) throw error;
}

export async function listNotifications(signal: AbortSignal): Promise<NotificationItem[]> {
  const { data, error } = await notificationClient().from('notifications')
    .select('id,cleaning_target_id,title,body,scheduled_at,status')
    .lte('scheduled_at', new Date().toISOString()).neq('status', 'cancelled')
    .order('scheduled_at', { ascending: false }).order('id').limit(100).abortSignal(signal);
  if (error) throw error;
  return data;
}
