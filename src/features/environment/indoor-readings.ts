import { supabase } from '../../lib/supabase';

export type IndoorReading = {
  id: string;
  room_id: string;
  temperature: number | null;
  humidity: number | null;
  measured_at: string;
  created_at: string;
};

export type IndoorReadingStatus = {
  hasReading: boolean;
  validity: 'undetermined';
  elapsedMinutes: number | null;
};

function client() {
  if (!supabase) throw new Error('Supabase is unavailable');
  return supabase;
}

export function getIndoorReadingStatus(reading: IndoorReading | null, now = Date.now()): IndoorReadingStatus {
  if (!reading) return { hasReading: false, validity: 'undetermined', elapsedMinutes: null };
  const elapsed = now - new Date(reading.measured_at).getTime();
  return {
    hasReading: true,
    validity: 'undetermined',
    elapsedMinutes: Number.isFinite(elapsed) ? Math.max(0, Math.floor(elapsed / 60_000)) : null,
  };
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

export async function saveIndoorReading(roomId: string, temperature: number, humidity: number): Promise<IndoorReading> {
  const { data, error } = await client().from('environment_readings')
    .insert({ room_id: roomId, region_id: null, environment_type: 'indoor', temperature, humidity, source: 'manual', measured_at: new Date().toISOString() })
    .select('id,room_id,temperature,humidity,measured_at,created_at').single();
  if (error) throw error;
  return data as IndoorReading;
}
