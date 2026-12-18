import type { RoomPoint } from '../room-outline';

export const ROOM_UNITS_PER_METER = 100;

export function roomWorldPosition(point: RoomPoint, center: RoomPoint, height = 0): [number, number, number] {
  return [(point.x - center.x) / ROOM_UNITS_PER_METER, height, (point.y - center.y) / ROOM_UNITS_PER_METER];
}

// A clockwise turn in 2D (right to down) is a negative turn about Three.js Y.
export function roomWorldRotation(degrees: number) {
  return -degrees * Math.PI / 180;
}

export function furnitureModelScale(width: number, depth: number, size: { x: number; z: number }): [number, number, number] {
  const x = width / ROOM_UNITS_PER_METER / Math.max(size.x, 0.001);
  const z = depth / ROOM_UNITS_PER_METER / Math.max(size.z, 0.001);
  return [x, Math.min(x, z), z];
}
