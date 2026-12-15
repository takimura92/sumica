import { supabase } from '../../lib/supabase';

export type IndoorReading = {
  id: string;
  room_id: string;
  temperature: number | null;
  humidity: number | null;
  measured_at: string;
  created_at: string;
};

function client() {
  if (!supabase) throw new Error('Supabase is unavailable');
  return supabase;
}

export async function getLatestIndoorReading(roomId: string): Promise<IndoorReading | null> {
  const { data, error } = await client().from('environment_readings')
    .select('id,room_id,temperature,humidity,measured_at,created_at')
    .eq('room_id', roomId).eq('environment_type', 'indoor')
    .order('measured_at', { ascending: false })
    .order('created_at', { ascending: false })
    .order('id', { ascending: false }).limit(1).maybeSingle();
  if (error) throw error;
  return data as IndoorReading | null;
}

export async function saveIndoorReading(roomId: string, temperature: number | null, humidity: number | null): Promise<void> {
  const { error } = await client().from('environment_readings')
    .insert({ room_id: roomId, region_id: null, environment_type: 'indoor', temperature, humidity, source: 'manual', measured_at: new Date().toISOString() });
  if (error) throw error;
}
