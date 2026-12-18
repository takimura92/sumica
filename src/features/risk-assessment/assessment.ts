import { supabase } from '../../lib/supabase';
import { groupedTargets } from '../cleaning/bed-targets';
import { getLatestIndoorReading, type IndoorReading } from '../environment/indoor-readings';
import { furnitureFitsOutline } from '../rooms/layout/layout-geometry';
import type { RoomLayout } from '../rooms/room-data';
import { analyzeClimate } from './climate';
import { analyzeAllergens, analyzeDust, analyzeTarget, maintenanceTrend, prioritize, type Target, type Task } from './maintenance';

type Log = { performed_at: string };
type Row = Omit<Target, 'latest' | 'room_id'> & {
  cleaning: Log[];
  washing: Log[];
  drying: Log[];
  furniture: { furniture_catalog: { material: string | null; furniture_type: string } | null } | null;
};

const WINDOW = 30;

async function loadTargets(roomId: string, signal: AbortSignal, includeTrend: boolean) {
  if (!supabase) throw new Error('Supabase is unavailable');
  const targets: Target[] = [];
  const history = new Map<string, number[]>();
  const size = 200;
  for (let offset = 0; ; offset += size) {
    let query = supabase.from('cleaning_targets')
      .select('id,name,furniture_id,target_type,default_activity_type,furniture(furniture_catalog(material,furniture_type)),cleaning:maintenance_logs(performed_at),washing:maintenance_logs(performed_at),drying:maintenance_logs(performed_at)')
      .eq('room_id', roomId).eq('is_active', true).order('id');
    for (const activity of ['cleaning', 'washing', 'drying']) {
      query = query.eq(activity + '.activity_type', activity)
        .order('performed_at', { referencedTable: activity, ascending: false })
        // One daily entry per target plus the last entry before the window.
        .limit(includeTrend ? WINDOW + 1 : 1, { referencedTable: activity });
    }
    const { data, error } = await query.range(offset, offset + size - 1).abortSignal(signal)
      .overrideTypes<Row[], { merge: false }>();
    if (error) throw error;
    for (const { furniture, cleaning, washing, drying, ...row } of data) {
      if (includeTrend) {
        for (const [activity, logs] of Object.entries({ cleaning, washing, drying })) {
          history.set(row.id + ':' + activity, logs.map(log => Date.parse(log.performed_at)));
        }
      }
      targets.push({
        ...row, room_id: roomId, catalog: furniture?.furniture_catalog?.furniture_type, material: furniture?.furniture_catalog?.material,
        latest: { cleaning: cleaning[0]?.performed_at, washing: washing[0]?.performed_at, drying: drying[0]?.performed_at },
      });
    }
    if (data.length < size) return { targets: groupedTargets(targets), history };
  }
}

async function indoorHistory(roomId: string, start: number, signal: AbortSignal) {
  if (!supabase) throw new Error('Supabase is unavailable');
  const readings: IndoorReading[] = [];
  for (let offset = 0; ; offset += 200) {
    const { data, error } = await supabase.from('environment_readings')
      .select('id,room_id,temperature,humidity,measured_at,created_at')
      .eq('room_id', roomId).eq('environment_type', 'indoor')
      .order('measured_at', { ascending: false }).order('created_at', { ascending: false }).order('id', { ascending: false })
      .range(offset, offset + 199).abortSignal(signal);
    if (error) throw error;
    readings.push(...data);
    if (data.length < 200 || Date.parse(data[data.length - 1].measured_at) < start) return readings;
  }
}

function dailyTrend(days: number[], now: number, readings: IndoorReading[], tasks: Task[], history: Map<string, number[]>) {
  return days.map((day, index) => {
    const at = index === days.length - 1 ? now : days[index + 1] - 1;
    const reading = readings.find(item => Date.parse(item.measured_at) <= at);
    const measured = reading && Date.parse(reading.measured_at) >= day ? reading : null;
    const { df, mpi } = analyzeClimate(measured);
    return {
      day,
      maintenance: maintenanceTrend(tasks, history, at),
      environment: {
        value: mpi,
        detail: !measured ? '記録なし' : df === null ? '温度または湿度が未入力'
          : `${measured.temperature}℃・湿度${measured.humidity}%${mpi === null ? '（予測範囲外）' : ''}`,
      },
    };
  });
}

export async function loadAssessment(room: RoomLayout, signal: AbortSignal, includeTrend = false) {
  const start = new Date();
  start.setHours(0, 0, 0, 0);
  start.setDate(start.getDate() - WINDOW + 1);
  const [readings, { targets, history }] = await Promise.all([
    (includeTrend ? indoorHistory(room.id, start.getTime(), signal)
      : getLatestIndoorReading(room.id).then(item => item ? [item] : [])).catch(() => undefined),
    loadTargets(room.id, signal, includeTrend),
  ]);
  const reading = readings ? readings[0] ?? null : undefined;
  const climate = analyzeClimate(reading ?? null);
  const date = new Date();
  const now = date.getTime();
  const days = Array.from({ length: WINDOW }, (_, i) =>
    new Date(date.getFullYear(), date.getMonth(), date.getDate() - WINDOW + 1 + i).getTime());
  const tasks = prioritize(targets.flatMap(target => analyzeTarget(target, now, climate.reasons)));
  const vertices = room.shape_vertices;
  // 配置図で外枠を片側10座標単位広げて壁にかかる家具。実測の隙間ではない。
  const wallItems = vertices?.length ? room.furniturePlacements.filter(item =>
    furnitureFitsOutline(item, vertices)
    && !furnitureFitsOutline({ ...item, width: item.width + 20, depth: item.depth + 20 }, vertices)
  ).map(item => item.name) : [];
  const warnings = tasks.filter(task => task.warning);
  const warningIds = new Set(warnings.flatMap(({ target }) =>
    target.furniture_id && target.target_type === 'furniture' ? [target.furniture_id] : []));
  return {
    room, reading, targets, climate, tasks, warnings, warningIds,
    trend: includeTrend ? dailyTrend(days, now, readings ?? [], tasks, history) : [],
    dust: analyzeDust(tasks, room.floor_material, wallItems),
    allergens: analyzeAllergens(tasks),
    due: tasks.filter(task => task.ratio !== null && task.ratio >= 1),
  };
}

export type Assessment = Awaited<ReturnType<typeof loadAssessment>>;
