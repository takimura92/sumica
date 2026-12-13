import { supabase } from '../../lib/supabase';

export const ACTIVITY_LABELS = { cleaning: '掃除', washing: '洗濯', drying: '乾燥' };
export const MAINTENANCE_NOTE_MAX_LENGTH = 300;
export type ActivityType = keyof typeof ACTIVITY_LABELS;

export type MaintenanceEntry = {
  id: string;
  activity_type: ActivityType;
  performed_at: string;
  note: string | null;
};

export type MaintenanceLog = MaintenanceEntry & {
  cleaning_targets: { name: string; rooms: { name: string } | null } | null;
};

export function getLocalDayBounds(now = new Date()) {
  const year = now.getFullYear();
  const month = now.getMonth();
  const day = now.getDate();
  return {
    start: new Date(year, month, day).toISOString(),
    end: new Date(year, month, day + 1).toISOString(),
  };
}

export async function recordMaintenance(targetId: string, activityType: ActivityType, note?: string) {
  if (!supabase) throw new Error('Supabase is not configured.');
  if (note !== undefined && note.length > MAINTENANCE_NOTE_MAX_LENGTH) throw new Error('Maintenance note is too long.');

  const savedNote = note?.trim() || null;
  const { start, end } = getLocalDayBounds();
  const { data, error } = await supabase.rpc('record_daily_maintenance', {
    p_target_id: targetId,
    p_activity_type: activityType,
    p_day_start: start,
    p_next_day_start: end,
    p_note: savedNote,
  }).single().overrideTypes<Omit<MaintenanceEntry, 'note'> & { created: boolean }, { merge: false }>();
  if (error) throw error;
  if (!data) throw new Error('Maintenance record was not returned.');
  if (data.created) return { ...data, note: savedNote };

  const { data: current, error: noteError } = await supabase.from('maintenance_logs')
    .select('id,activity_type,performed_at,note').eq('id', data.id).single()
    .overrideTypes<MaintenanceEntry, { merge: false }>();
  if (noteError) throw noteError;
  if (!current) throw new Error('Maintenance record was not returned.');
  return { ...current, created: false };
}

export async function updateMaintenance(entry: MaintenanceEntry, activityType: ActivityType, note?: string) {
  if (!supabase) throw new Error('Supabase is not configured.');
  if (note !== undefined && note.length > MAINTENANCE_NOTE_MAX_LENGTH) throw new Error('Maintenance note is too long.');

  const { start, end } = getLocalDayBounds();
  const query = supabase.from('maintenance_logs')
    .update({ activity_type: activityType, ...(note !== undefined && { note: note.trim() || null }) })
    .eq('id', entry.id)
    .eq('activity_type', entry.activity_type)
    .gte('performed_at', start)
    .lt('performed_at', end);
  const matchingNote = entry.note === null ? query.is('note', null) : query.eq('note', entry.note);
  const { data, error } = await matchingNote.select('id').maybeSingle();
  if (error) throw error;
  return data !== null;
}

export async function removeMaintenance(entry: MaintenanceEntry) {
  if (!supabase) throw new Error('Supabase is not configured.');

  const query = supabase.from('maintenance_logs').delete().eq('id', entry.id).eq('activity_type', entry.activity_type);
  // Only remove the version shown to the user, in case it was edited elsewhere.
  const matchingNote = entry.note === null ? query.is('note', null) : query.eq('note', entry.note);
  const { data, error } = await matchingNote.select('id').maybeSingle();
  if (error) throw error;
  return data !== null;
}

const PAGE_SIZE = 500;

export async function fetchMaintenanceLogs(
  monthStart: Date,
  nextMonthStart: Date,
  targetId: string | undefined,
  signal: AbortSignal,
): Promise<MaintenanceLog[]> {
  const client = supabase;
  if (!client) throw new Error('Supabase is not configured.');

  const logs: MaintenanceLog[] = [];
  for (let offset = 0; ; offset += PAGE_SIZE) {
    let query = client
      .from('maintenance_logs')
      .select('id, activity_type, performed_at, note, cleaning_targets(name, rooms(name))')
      .gte('performed_at', monthStart.toISOString())
      .lt('performed_at', nextMonthStart.toISOString());
    if (targetId) query = query.eq('cleaning_target_id', targetId);

    const { data, error } = await query
      .order('performed_at', { ascending: false })
      .order('id')
      .range(offset, offset + PAGE_SIZE - 1)
      .abortSignal(signal)
      .overrideTypes<MaintenanceLog[], { merge: false }>();

    if (error) throw error;
    logs.push(...data);
    if (data.length < PAGE_SIZE) return logs;
  }
}
