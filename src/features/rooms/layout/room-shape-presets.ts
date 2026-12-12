import type { RoomPoint } from './room-outline';

const presets = [
  { id: 'rectangle', label: '長方形', corners: [[0, 0], [400, 0], [400, 360], [0, 360]] },
  { id: 'l-shape', label: 'L字型', corners: [[0, 0], [400, 0], [400, 190], [240, 190], [240, 400], [0, 400]] },
  { id: 'recess', label: '凹型', corners: [[0, 0], [130, 0], [130, 145], [270, 145], [270, 0], [400, 0], [400, 360], [0, 360]] },
  { id: 'projection', label: '凸型', corners: [[0, 100], [105, 100], [105, 0], [295, 0], [295, 100], [400, 100], [400, 360], [0, 360]] },
  { id: 'mirrored-l', label: '逆L字型', corners: [[0, 0], [400, 0], [400, 400], [160, 400], [160, 190], [0, 190]] },
  { id: 'stepped', label: '段付き', corners: [[0, 0], [320, 0], [320, 120], [400, 120], [400, 400], [100, 400], [100, 280], [0, 280]] },
] as const;

export const ROOM_SHAPE_PRESETS = presets.map(({ id, label, corners }) => ({
  id, label, vertices: corners.map(([x, y]): RoomPoint => ({ x, y })),
}));

export const DEFAULT_ROOM_OUTLINE = ROOM_SHAPE_PRESETS[0].vertices;
