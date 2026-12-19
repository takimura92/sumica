export type RoomPoint = { x: number; y: number };
export type RoomOpening = {
  id?: string;
  structure_type: 'window' | 'door';
  x: number;
  y: number;
  width: number;
  depth: number;
  rotation: number;
};

export function sameRoomShape(first: readonly RoomPoint[] | null, second: readonly RoomPoint[] | null) {
  if (first === second) return true;
  if (!first || !second || first.length !== second.length) return false;
  return first.every((point, index) => point.x === second[index].x && point.y === second[index].y);
}

export function roomWalls(vertices: readonly RoomPoint[]) {
  return vertices.map((start, index) => {
    const end = vertices[(index + 1) % vertices.length];
    return { start, end, length: Math.abs(end.x - start.x) + Math.abs(end.y - start.y) };
  });
}

type Wall = ReturnType<typeof roomWalls>[number];

export const MIN_OPENING_WIDTH = 30;

export function doorSwingFits(walls: Wall[], wallIndex: number, opening: RoomOpening) {
  const wall = walls[wallIndex];
  if (!wall) return false;
  const tx = (wall.end.x - wall.start.x) / wall.length;
  const ty = (wall.end.y - wall.start.y) / wall.length;
  const hinge = { x: opening.x - tx * opening.width / 2, y: opening.y - ty * opening.width / 2 };
  const local = (point: RoomPoint) => ({
    x: (point.x - hinge.x) * tx + (point.y - hinge.y) * ty,
    y: (point.y - hinge.y) * tx - (point.x - hinge.x) * ty,
  });
  const epsilon = 0.001;

  return walls.every(({ start, end }, index) => {
    if (index === wallIndex) return true;
    const a = local(start);
    const b = local(end);
    if (Math.max(a.x, b.x) <= epsilon || Math.max(a.y, b.y) <= epsilon) return true;
    const x = Math.max(0, Math.min(a.x, b.x));
    const y = Math.max(0, Math.min(a.y, b.y));
    return Math.hypot(x, y) >= opening.width - epsilon;
  });
}

function validOutline(vertices: RoomPoint[]) {
  if (vertices.length < 4 || vertices.length > 50) return false;
  const walls = roomWalls(vertices);
  let area = 0;
  for (const [index, { start, end, length }] of walls.entries()) {
    if (length < 10 || (start.x === end.x) === (start.y === end.y)) return false;
    const next = walls[(index + 1) % walls.length].end;
    if ((start.x === end.x && end.x === next.x && (end.y - start.y) * (next.y - end.y) < 0) ||
        (start.y === end.y && end.y === next.y && (end.x - start.x) * (next.x - end.x) < 0)) return false;
    area += start.x * end.y - end.x * start.y;
    for (let other = index + 2; other < walls.length; other++) {
      if (index === 0 && other === walls.length - 1) continue;
      const { start: a, end: b } = walls[other];
      if (Math.max(Math.min(start.x, end.x), Math.min(a.x, b.x)) <= Math.min(Math.max(start.x, end.x), Math.max(a.x, b.x)) &&
          Math.max(Math.min(start.y, end.y), Math.min(a.y, b.y)) <= Math.min(Math.max(start.y, end.y), Math.max(a.y, b.y))) return false;
    }
  }
  return area > 0;
}

export function moveRoomWall(vertices: RoomPoint[], index: number, distance: number) {
  const walls = roomWalls(vertices);
  const wall = walls[index];
  const axis = wall.start.x === wall.end.x ? 'x' : 'y';
  const next = (index + 1) % vertices.length;
  const moved = vertices.map((point, i) => i === index || i === next ? { ...point, [axis]: point[axis] + distance } : point);
  return validOutline(moved) ? moved : null;
}

export function roomContainsPoint(vertices: readonly RoomPoint[], { x, y }: RoomPoint) {
  return roomWalls(vertices).reduce((inside, { start, end }) => (
    start.x === end.x && x < start.x && (start.y > y) !== (end.y > y) ? !inside : inside
  ), false);
}

export function openingOnWall(wall: Wall, structure_type: RoomOpening['structure_type'], width: number, position: number): RoomOpening {
  const half = width / 2;
  const offset = Math.max(half, Math.min(wall.length - half, wall.length * position / 100));
  const ratio = offset / wall.length;
  return {
    structure_type, width, depth: 12,
    x: wall.start.x + (wall.end.x - wall.start.x) * ratio,
    y: wall.start.y + (wall.end.y - wall.start.y) * ratio,
    rotation: wall.start.y === wall.end.y ? 0 : 90,
  };
}

export function locateOpening(walls: Wall[], opening: RoomOpening) {
  const vertical = opening.rotation % 180 === 90;
  return walls.findIndex(({ start, end, length }) => {
    if (vertical !== (start.x === end.x)) return false;
    const fixedDistance = vertical ? opening.x - start.x : opening.y - start.y;
    const offset = vertical ? (opening.y - start.y) * Math.sign(end.y - start.y) : (opening.x - start.x) * Math.sign(end.x - start.x);
    return Math.abs(fixedDistance) < 0.001 && offset >= opening.width / 2 - 0.001 && offset <= length - opening.width / 2 + 0.001;
  });
}
