import type { FurniturePlacement } from './furniture-catalog';

type Point = { x: number; y: number };
type Bounds = { x: number; y: number; width: number; depth: number };
export type LayoutViewport = { offsetX: number; offsetY: number; scale: number };

export function getRoomBounds(vertices: readonly Point[]): Bounds {
  const xs = vertices.map(({ x }) => x);
  const ys = vertices.map(({ y }) => y);
  const x = Math.min(...xs);
  const y = Math.min(...ys);
  return { x, y, width: Math.max(...xs) - x, depth: Math.max(...ys) - y };
}

export function fitRoom(bounds: Bounds, width: number, height: number): LayoutViewport {
  const scale = Math.min((width - 24) / bounds.width, (height - 24) / bounds.depth);
  return {
    scale,
    offsetX: (width - bounds.width * scale) / 2 - bounds.x * scale,
    offsetY: (height - bounds.depth * scale) / 2 - bounds.y * scale,
  };
}

export function toRoomPoint(x: number, y: number, viewport: LayoutViewport): Point {
  'worklet';
  return { x: (x - viewport.offsetX) / viewport.scale, y: (y - viewport.offsetY) / viewport.scale };
}

export function hitFurniture(items: readonly FurniturePlacement[], point: Point) {
  'worklet';
  for (let index = items.length - 1; index >= 0; index--) {
    const item = items[index];
    const angle = item.rotation * Math.PI / 180;
    const dx = point.x - item.x;
    const dy = point.y - item.y;
    const localX = dx * Math.cos(angle) + dy * Math.sin(angle);
    const localY = -dx * Math.sin(angle) + dy * Math.cos(angle);
    const x = localX / item.width + 0.5;
    const y = localY / item.depth + 0.5;
    if (x < 0 || x > 1 || y < 0 || y > 1) continue;
    if (item.catalog_id === 'cornerSofa' && x < 130 / 200 && y > 80 / 145) continue;
    if (item.catalog_id === 'cornerTable' && x < 100 / 160 && y > 60 / 125) continue;
    if (['roundRug', 'bin', 'stoolWood', 'sideTableWood', 'beanBag'].includes(item.catalog_id) &&
        Math.hypot(x - 0.5, y - 0.5) > 0.5) continue;
    return item;
  }
  return null;
}

export function keepInsideRoom(item: FurniturePlacement, bounds: Bounds): FurniturePlacement {
  'worklet';
  const angle = item.rotation * Math.PI / 180;
  const cos = Math.abs(Math.cos(angle));
  const sin = Math.abs(Math.sin(angle));
  const halfWidth = (item.width * cos + item.depth * sin) / 2;
  const halfDepth = (item.width * sin + item.depth * cos) / 2;
  return {
    ...item,
    x: Math.min(bounds.x + bounds.width - halfWidth, Math.max(bounds.x + halfWidth, item.x)),
    y: Math.min(bounds.y + bounds.depth - halfDepth, Math.max(bounds.y + halfDepth, item.y)),
  };
}
