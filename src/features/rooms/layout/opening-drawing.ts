import { doorSwingFits, locateOpening, roomWalls, type RoomOpening, type RoomPoint } from './room-outline';

export function roomOpeningDrawings(vertices: readonly RoomPoint[], openings: readonly RoomOpening[]) {
  const walls = roomWalls(vertices);
  return openings.flatMap(opening => {
    const wallIndex = locateOpening(walls, opening);
    const wall = walls[wallIndex];
    if (!wall) return [];
    const { width } = opening;
    const half = width / 2;
    const jamb = Math.min(5, width / 6);
    const door = opening.structure_type === 'door';
    const swing = door && doorSwingFits(walls, wallIndex, opening);
    const vertical = wall.start.x === wall.end.x;
    const halfWidth = vertical ? jamb : half;
    const halfDepth = vertical ? half : jamb;
    const frame = `M ${-half} ${-jamb} H ${half} V ${jamb} H ${-half} Z`;
    return [{
      opening,
      wallIndex,
      angle: Math.atan2(wall.end.y - wall.start.y, wall.end.x - wall.start.x),
      mask: swing ? `M ${-half} 0 H ${half}` : frame,
      arc: swing ? `M ${-half} ${width} A ${width} ${width} 0 0 0 ${half} 0` : null,
      frameCorners: [
        { x: opening.x - halfWidth, y: opening.y - halfDepth },
        { x: opening.x + halfWidth, y: opening.y + halfDepth },
      ],
      path: door
        ? (swing ? `M ${-half} 0 V ${width} M ${half} 0 V ${jamb}` : frame)
        : `${frame} M ${-half} 0 H ${half}`,
    }];
  });
}
