import { supabase } from '../../lib/supabase';
import { groupedTargets, type BedTarget } from './bed-targets';
import { getLocalDayBounds, type ActivityType, type MaintenanceEntry } from './maintenance-logs';

export type CleaningTarget = {
  id: string;
  room_id: string;
  catalog?: string;
  furniture_id: string | null;
  target_type: 'furniture' | 'individual' | 'place';
  name: string;
  default_activity_type: ActivityType;
  rooms: { id: string; name: string; room_type: string };
  maintenance_logs: MaintenanceEntry[];
  today_logs: MaintenanceEntry[];
};

const PAGE_SIZE = 200;
type FurnitureRelation = { furniture: { furniture_catalog: { furniture_type: string } | null } | null };

export async function fetchFurnitureTargetIds(roomId: string, signal: AbortSignal) {
  if (!supabase) throw new Error('Supabase is not configured.');

  const { data, error } = await supabase.from('cleaning_targets')
    .select('id,furniture_id')
    .eq('room_id', roomId)
    .eq('target_type', 'furniture')
    .eq('is_active', true)
    .abortSignal(signal);
  if (error) throw error;
  return new Map<string, string>(data.map(target => [target.furniture_id, target.id]));
}

export async function fetchCleaningTargets(signal: AbortSignal, targetId?: string) {
  const client = supabase;
  if (!client) throw new Error('Supabase is not configured.');

  const { start, end } = getLocalDayBounds();
  const targets: CleaningTarget[] = [];
  for (let offset = 0; ; offset += PAGE_SIZE) {
    let query = client.from('cleaning_targets')
      .select('id,room_id,furniture_id,target_type,name,default_activity_type,furniture(furniture_catalog(furniture_type)),rooms!inner(id,name,room_type),maintenance_logs(id,performed_at,activity_type,note),today_logs:maintenance_logs(id,performed_at,activity_type,note)')
      .eq('is_active', true)
      .is('rooms.deleted_at', null)
      .gte('today_logs.performed_at', start)
      .lt('today_logs.performed_at', end);
    query = targetId ? query.eq('id', targetId) : query.lt('maintenance_logs.performed_at', start);

    const { data, error } = await query
      .order('name')
      .order('id')
      .order('performed_at', { ascending: false, referencedTable: 'maintenance_logs' })
      .order('performed_at', { ascending: false, referencedTable: 'today_logs' })
      .order('id', { ascending: false, referencedTable: 'today_logs' })
      .limit(1, { referencedTable: 'maintenance_logs' })
      .range(offset, offset + PAGE_SIZE - 1)
      .abortSignal(signal)
      .overrideTypes<(CleaningTarget & FurnitureRelation)[], { merge: false }>();
    if (error) throw error;
    targets.push(...data.map(({ furniture, ...row }) => ({ ...row, catalog: furniture?.furniture_catalog?.furniture_type })));
    if (data.length < PAGE_SIZE) return targetId ? targets : groupedTargets(targets);
  }
}

export async function getOrCreatePillow(bed: BedTarget, signal: AbortSignal) {
  if (!supabase || !bed.furniture_id) throw new Error('Missing bed');
  const { data, error } = await supabase.rpc('get_or_create_pillow', { p_bed_target: bed.id }).abortSignal(signal);
  if (error) throw error;
  if (typeof data !== 'string') throw new Error('Missing pillow');
  return data;
}
