import type { FurniturePlacement } from './furniture-catalog';

export function inStackOrder<T extends { stack_order: number | null }>(items: T[]) {
  return items.slice().sort((a, b) => (a.stack_order ?? Infinity) - (b.stack_order ?? Infinity));
}

export function inAdditionOrder(items: FurniturePlacement[], ids: string[]) {
  const byId = new Map(items.map(item => [item.id, item]));
  return ids.flatMap(id => byId.get(id) ?? []);
}

// The RPC assigns creation times in payload order, including for newly added items.
export function furniturePayload(items: FurniturePlacement[], ids: string[], existing: Set<string>) {
  const layers = new Map(items.map((item, index) => [item.id, index]));
  return inAdditionOrder(items, ids).map(item => ({
    ...item, id: existing.has(item.id) ? item.id : null, stack_order: layers.get(item.id),
  }));
}
