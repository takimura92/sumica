import type { ActivityType } from '../cleaning/maintenance-logs';

type Rule = { activity: ActivityType; days: number; method: string; allergen: boolean };

// 専用の間隔がない対象にも、材質に依存しない週1回の目安を使う。
const defaultDays = 7;
const defaultMethods = { cleaning: '掃除', washing: '洗濯', drying: '乾燥' };

// 鼻アレルギー診療ガイドライン2016 表17を参考にしたアプリの目安。
// 週2回の換算、家具への割り当て、点検の間隔はsumica設定。
const rules = {
  bed: { activity: 'cleaning', days: 7, method: 'まとめて掃除', allergen: true },
  floor: { activity: 'cleaning', days: 3.5, method: '掃除機がけ', allergen: true },
  fabric: { activity: 'cleaning', days: 7, method: '掃除機がけ', allergen: true },
  dry: { activity: 'drying', days: 3.5, method: '乾燥', allergen: true },
  cover: { activity: 'washing', days: 7, method: '洗濯', allergen: true },
  desk: { activity: 'cleaning', days: 7, method: '拭き掃除', allergen: false },
  storage: { activity: 'cleaning', days: 7, method: '周りの点検', allergen: false },
} satisfies Record<string, Rule>;

export type Target = {
  id: string;
  room_id: string;
  name: string;
  furniture_id: string | null;
  target_type: 'furniture' | 'individual' | 'place';
  default_activity_type: ActivityType;
  latest: Partial<Record<ActivityType, string>>;
  catalog?: string;
  material?: string | null;
};

function recommendations(target: Target): Rule[] {
  const { name, material } = target;
  const kind = target.target_type === 'furniture' ? target.catalog : undefined;
  if (kind === 'bed' || (!kind && name === 'ベッド')) return [rules.bed];
  if (/^(枕|まくら)(カバー)?$/.test(name)) return [rules.cover];
  if (kind === 'desk') return [rules.desk];
  if (kind && ['wardrobeWood', 'dresserWood', 'bookshelfWood', 'openRackWhite', 'dishCabinetWood', 'shoeCabinetWood'].includes(kind)) return [rules.storage];
  if (kind === 'sofa' || kind === 'cornerSofa' || /ソファ/.test(name)) {
    return /布製|ファブリック/.test(name) || /布|fabric|textile|綿|cotton|ファブリック/i.test(material ?? '') ? [rules.fabric] : [];
  }
  if (kind) return [];
  if (name === '布団（乾燥）') return [rules.dry];
  if (name === '布団（掃除）') return [rules.fabric];
  if (/シーツ|(?:布団|ふとん|枕|まくら)カバー/.test(name)) return [rules.cover];
  if (/壁際|壁ぎわ|ベッド(の)?下|床$|床面$/.test(name)) return [rules.floor];
  if (/マットレス/.test(name)) return [rules.fabric];
  if (/布団$|ふとん$/.test(name)) return [rules.fabric, rules.dry];
  if (/デスク$|机$/.test(name)) return [rules.desk];
  if (/収納|押し入れ|押入れ|クローゼット/.test(name)) return [rules.storage];
  return [];
}

export function dueRatio(last: string | undefined, days: number, now: number) {
  const elapsed = last ? now - Date.parse(last) : NaN;
  return elapsed >= 0 ? elapsed / (86400000 * days) : null;
}

// sumicaの行動提案。科学的な危険度ではない。
export function warningReason(ratio: number | null, reasons: readonly string[], spotsReported = false) {
  if (spotsReported) return 'カビらしき汚れを確認しました。湿気の原因を確認しましょう。';
  if (ratio === null) return null;
  if (ratio >= 2) return '目安の2倍以上、間隔が空いています。';
  if (ratio >= 1 && reasons.length) return `前回の室内記録は${reasons[0]}温湿度でした。`;
  return null;
}

export function analyzeTarget(target: Target, now: number, reasons: readonly string[]) {
  const plans = recommendations(target);
  const activity = target.default_activity_type;
  const tasks = plans.length ? plans : [{
    activity, method: defaultMethods[activity], days: defaultDays, allergen: false,
  }];
  return tasks.map(plan => {
    const last = target.latest[plan.activity];
    const ratio = dueRatio(last, plan.days, now);
    const daysFromDue = ratio === null || !last ? null : (now - Date.parse(last) - plan.days * 86400000) / 86400000;
    return { ...plan, target, last, ratio, daysFromDue, warning: warningReason(ratio, reasons) };
  });
}

export type Task = ReturnType<typeof analyzeTarget>[number];

export function groupByRecord(tasks: Task[]) {
  const groups: Record<'ranked' | 'first' | 'checkDate', Task[]> = {
    ranked: [], first: [], checkDate: [],
  };
  for (const task of tasks) {
    if (task.ratio !== null) groups.ranked.push(task);
    else if (!task.last) groups.first.push(task);
    else groups.checkDate.push(task);
  }
  return groups;
}

export function priorityLevel({ ratio, warning }: Task) {
  if (ratio === null) return null;
  if (warning) return '高';
  return ratio >= 1 ? '中' : '低';
}

export function prioritize(tasks: Task[]) {
  return tasks.slice().sort((a, b) => (b.ratio ?? -1) - (a.ratio ?? -1)
    || a.target.id.localeCompare(b.target.id) || a.activity.localeCompare(b.activity));
}

export function todayPriorities(tasks: Task[], dayStart: number) {
  const seen = new Set<string>();
  return prioritize(tasks).filter(({ target, ratio }) => {
    if (ratio === null || seen.has(target.id)) return false;
    if (Object.values(target.latest).some(date => date && Date.parse(date) >= dayStart)) return false;
    seen.add(target.id);
    return true;
  }).slice(0, 2);
}

export function maintenanceTrend(tasks: Task[], history: Map<string, number[]>, at: number) {
  let value: number | null = null;
  let daysFromDue: number | null = null;
  let detail = '記録なし';
  for (const { target, activity, days, method } of tasks) {
    const last = history.get(target.id + ':' + activity)?.find(time => time <= at);
    if (last === undefined) continue;
    const ratio = (at - last) / (86400000 * days);
    if (value === null || ratio > value) {
      value = ratio;
      daysFromDue = (at - last - days * 86400000) / 86400000;
      detail = `${target.name}・${method}（目安${days}日）`;
    }
  }
  return { value, detail, daysFromDue };
}

// 宮崎ら (2002) 図3、川上ら (2016)。回収割合を倍率にしない。
const floorAdvice: Record<string, string> = {
  フローリング: 'ほこりを取りやすい床です。壁際も忘れずに。',
  畳: '畳の目に沿って丁寧に掃除機をかけましょう。',
  カーペット: '繊維にほこりが残りやすいので、丁寧に掃除機をかけましょう。',
  クッションフロア: '床の表面と隅のほこりを取りましょう。',
  タイル: '表面と目地のほこりを取りましょう。',
};

function summarize(tasks: Task[]) {
  const known = tasks.filter(task => task.ratio !== null);
  const due = known.filter(task => task.ratio! >= 1);
  return { due, known: known.length, missing: tasks.length - known.length };
}

export function analyzeDust(tasks: Task[], floor: string | null, wallItems: string[]) {
  return {
    ...summarize(tasks.filter(task => task.activity === 'cleaning')),
    floor: floor && floorAdvice[floor] || '床材に合った方法で掃除しましょう。',
    wallItems,
    sources: ['宮崎ら 2002', 'Maasら 2003'],
  };
}

export function analyzeAllergens(tasks: Task[]) {
  return { ...summarize(tasks.filter(task => task.allergen)), sources: ['鼻アレルギー診療ガイドライン 2016', 'Vojtaら 2001'] };
}
