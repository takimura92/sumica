import { supabase } from '../../lib/supabase';

export type MaintenanceLog = {
  id: string;
  activity_type: 'cleaning' | 'washing' | 'drying';
  performed_at: string;
  note: string | null;
  cleaning_targets: { name: string; rooms: { name: string } | null } | null;
};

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
