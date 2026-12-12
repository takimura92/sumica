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
    if (Math.abs(localX) <= item.width / 2 && Math.abs(localY) <= item.depth / 2) return item;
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

export function furnitureFitsOutline(item: Pick<FurniturePlacement, 'x' | 'y' | 'width' | 'depth' | 'rotation'>, vertices: readonly Point[]) {
  'worklet';
  const sideways = item.rotation % 180 !== 0;
  const halfWidth = (sideways ? item.depth : item.width) / 2;
  const halfDepth = (sideways ? item.width : item.depth) / 2;
  const epsilon = 0.000001;
  const left = item.x - halfWidth + epsilon;
  const right = item.x + halfWidth - epsilon;
  const top = item.y - halfDepth + epsilon;
  const bottom = item.y + halfDepth - epsilon;
  let inside = false;

  for (let i = 0; i < vertices.length; i++) {
    const start = vertices[i];
    const end = vertices[(i + 1) % vertices.length];
    if (start.x === end.x) {
      if (item.x < start.x && (start.y > item.y) !== (end.y > item.y)) inside = !inside;
      if (start.x > left && start.x < right && Math.min(start.y, end.y) < bottom && Math.max(start.y, end.y) > top) return false;
    } else if (start.y > top && start.y < bottom && Math.min(start.x, end.x) < right && Math.max(start.x, end.x) > left) {
      return false;
    }
  }
  return inside;
}
