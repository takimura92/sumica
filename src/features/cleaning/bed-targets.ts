export type BedTarget = {
  id: string;
  room_id: string;
  furniture_id: string | null;
  target_type: string;
  name: string;
  catalog?: string;
};

const bedding = ['シーツ', '布団カバー', 'マットレス', '布団（掃除）', '布団（乾燥）'];
const bundled = new Set([...bedding, 'ベッド下', 'ベッドの下', '布団', 'ふとん']);

export function isBed(target: BedTarget) {
  return target.target_type === 'furniture' && (target.catalog === 'bed' || (!target.catalog && target.name === 'ベッド'));
}

// 旧版の個別対象は過去の履歴に残し、今後の記録と優先順位からだけ除く。
export function groupedTargets<T extends BedTarget>(targets: T[]) {
  const beds = targets.filter(isBed);
  const rooms = new Set(beds.map(bed => bed.room_id));
  const ids = new Set(beds.map(bed => bed.furniture_id));
  return targets.filter(target => target.target_type === 'furniture' || !bundled.has(target.name)
    || !(target.furniture_id ? ids.has(target.furniture_id) : rooms.has(target.room_id)));
}
