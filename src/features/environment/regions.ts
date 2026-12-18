import { supabase } from '../../lib/supabase';
import type { Region } from './types';

// The current municipality master has one pair with the same prefecture and name.
export const HOMONYMOUS_REGION_NAMES: Readonly<Partial<Record<string, string>>> = {
  '01403': '古宇郡泊村（後志）',
  '01696': '国後郡泊村（国後島）',
};

export function regionDisplayName(region: Region): string {
  return HOMONYMOUS_REGION_NAMES[region.municipality_code] ?? region.municipality;
}

export class RegionSettingsError extends Error {}

function client() {
  if (!supabase) throw new RegionSettingsError('Supabaseの設定を確認してください。');
  return supabase;
}

const REGION_FIELDS = 'id,prefecture,municipality,municipality_code';

export async function findRegions(prefecture: string, municipality: string): Promise<Region[]> {
  const { data, error } = await client().from('regions')
    .select(REGION_FIELDS)
    .eq('prefecture', prefecture.trim())
    .eq('municipality', municipality.trim())
    .order('municipality_code');
  if (error) throw new RegionSettingsError('市区町村を確認できませんでした。');
  return data;
}

export async function getRegion(regionId: string): Promise<Region | null> {
  const { data, error } = await client().from('regions')
    .select(REGION_FIELDS).eq('id', regionId).maybeSingle();
  if (error) throw new RegionSettingsError('保存済みの市区町村を読み込めませんでした。');
  return data;
}

export async function getSavedRegionId(userId: string): Promise<string | null> {
  const { data, error } = await client().from('user_locations')
    .select('region_id').eq('profile_id', userId).maybeSingle();
  if (error) throw new RegionSettingsError('保存済みの地域を読み込めませんでした。');
  return data?.region_id ?? null;
}

export async function saveRegion(userId: string, regionId: string): Promise<void> {
  const { error } = await client().from('user_locations')
    .upsert({ profile_id: userId, region_id: regionId }, { onConflict: 'profile_id' });
  if (error) throw new RegionSettingsError('地域設定を保存できませんでした。');
}
