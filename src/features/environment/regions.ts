import { supabase } from '../../lib/supabase';
import type { Region } from './types';

export class RegionSettingsError extends Error {}

function client() {
  if (!supabase) throw new RegionSettingsError('Supabaseの設定を確認してください。');
  return supabase;
}

export async function listRegions(): Promise<Region[]> {
  const regions: Region[] = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await client().from('regions')
      .select('id,prefecture,municipality,latitude,longitude')
      .order('municipality_code').range(from, from + 999);
    if (error) throw new RegionSettingsError('市区町村マスターを読み込めませんでした。');
    regions.push(...(data ?? []));
    if (!data || data.length < 1000) break;
  }
  return regions.sort((a, b) => a.prefecture.localeCompare(b.prefecture, 'ja') || a.municipality.localeCompare(b.municipality, 'ja'));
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
