import { placeFurniture, type CatalogId, type FurnitureColor, type FurniturePlacement } from './layout/furniture-catalog';
import { openingOnWall, roomWalls, type RoomOpening, type RoomPoint } from './layout/room-outline';

type TemplateItem = {
  catalogId: CatalogId;
  x: number;
  y: number;
  width: number;
  depth: number;
  rotation?: number;
  color?: FurnitureColor;
};

export type RoomTemplate = {
  id: string;
  name: string;
  preview: number;
  previewAspectRatio: number;
  areaTatami: number;
  roomType: string;
  floorMaterial: string | null;
  width: number;
  depth: number;
  furniture: readonly TemplateItem[];
  openings?: readonly { wall: number; kind: RoomOpening['structure_type']; width: number; position: number }[];
};

// The source images show furniture arrangements, but do not show complete room boundaries or flooring.
// Their rectangular outlines are editable approximations in the app's virtual coordinates.
export const ROOM_TEMPLATES: readonly RoomTemplate[] = [
  {
    id: 'desk-round-rug', name: '机と丸いラグ',
    preview: require('../../../pictures/messageImage_1797574544136.jpg'),
    previewAspectRatio: 284 / 139,
    areaTatami: 6, roomType: '自室', floorMaterial: null, width: 400, depth: 360,
    furniture: [
      { catalogId: 'desk', x: 55, y: 50, width: 100, depth: 54 },
      { catalogId: 'bookshelfWood', x: 125, y: 28, width: 48, depth: 25 },
      { catalogId: 'bed', x: 285, y: 74, width: 110, depth: 200, rotation: 90, color: 'sky' },
      { catalogId: 'roundRug', x: 230, y: 245, width: 165, depth: 165, color: 'green' },
      { catalogId: 'sofa', x: 85, y: 295, width: 135, depth: 65, color: 'gray' },
    ],
  },
  {
    id: 'bed-sofa', name: 'ベッドとソファ',
    preview: require('../../../pictures/messageImage_1797574559422.jpg'),
    previewAspectRatio: 268 / 148,
    areaTatami: 6, roomType: '寝室', floorMaterial: null, width: 400, depth: 360,
    furniture: [
      { catalogId: 'bed', x: 145, y: 75, width: 105, depth: 210, rotation: 90, color: 'sky' },
      { catalogId: 'desk', x: 350, y: 52, width: 90, depth: 55 },
      { catalogId: 'bookshelfWood', x: 45, y: 230, width: 70, depth: 30 },
      { catalogId: 'sofa', x: 260, y: 295, width: 170, depth: 84, color: 'gray' },
    ],
  },
  {
    id: 'bed-desk-sofa', name: 'ベッド・机・ソファ',
    preview: require('../../../pictures/messageImage_1797574577958.jpg'),
    previewAspectRatio: 284 / 163,
    areaTatami: 6, roomType: '自室', floorMaterial: null, width: 400, depth: 360,
    furniture: [
      { catalogId: 'bed', x: 235, y: 70, width: 110, depth: 220, rotation: 90, color: 'sky' },
      { catalogId: 'desk', x: 160, y: 175, width: 120, depth: 65 },
      { catalogId: 'sofa', x: 260, y: 295, width: 175, depth: 85, color: 'gray' },
    ],
  },
  {
    id: 'tv-carpet-a', name: 'テレビとカーペット A',
    preview: require('../../../pictures/messageImage_1797574599545.jpg'),
    previewAspectRatio: 228 / 234,
    areaTatami: 6, roomType: 'リビング', floorMaterial: null, width: 360, depth: 420,
    furniture: [
      { catalogId: 'rugBeige', x: 185, y: 180, width: 255, depth: 265, color: 'sky' },
      { catalogId: 'bookshelfWood', x: 25, y: 85, width: 110, depth: 40, rotation: 90 },
      { catalogId: 'tvBlack', x: 190, y: 25, width: 105, depth: 24 },
      { catalogId: 'desk', x: 335, y: 83, width: 77, depth: 42, rotation: 90 },
      { catalogId: 'coffeeTableNatural', x: 185, y: 166, width: 95, depth: 55 },
      { catalogId: 'dresserWood', x: 32, y: 362, width: 55, depth: 35 },
      { catalogId: 'bed', x: 205, y: 357, width: 95, depth: 195, rotation: 90, color: 'sky' },
    ],
    openings: [
      { wall: 0, kind: 'window', width: 44, position: 91 },
      { wall: 1, kind: 'window', width: 95, position: 54 },
      { wall: 3, kind: 'door', width: 68, position: 52 },
    ],
  },
  {
    id: 'tv-carpet-b', name: 'テレビとカーペット B',
    preview: require('../../../pictures/messageImage_1797574612625.jpg'),
    previewAspectRatio: 228 / 234,
    areaTatami: 6, roomType: 'リビング', floorMaterial: null, width: 360, depth: 420,
    furniture: [
      { catalogId: 'rugBeige', x: 180, y: 181, width: 255, depth: 265, color: 'sky' },
      { catalogId: 'bookshelfWood', x: 25, y: 86, width: 110, depth: 40, rotation: 90 },
      { catalogId: 'tvBlack', x: 180, y: 25, width: 105, depth: 24 },
      { catalogId: 'desk', x: 335, y: 83, width: 77, depth: 42, rotation: 90 },
      { catalogId: 'coffeeTableNatural', x: 180, y: 168, width: 95, depth: 55 },
      { catalogId: 'dresserWood', x: 32, y: 362, width: 55, depth: 35 },
      { catalogId: 'bed', x: 194, y: 357, width: 95, depth: 195, rotation: 90, color: 'sky' },
    ],
    openings: [
      { wall: 0, kind: 'window', width: 44, position: 91 },
      { wall: 1, kind: 'window', width: 95, position: 54 },
      { wall: 3, kind: 'door', width: 68, position: 52 },
    ],
  },
  {
    id: 'bed-rug-chair', name: 'ベッドとラグ・椅子',
    preview: require('../../../pictures/messageImage_1797574630135.jpg'),
    previewAspectRatio: 287 / 176,
    areaTatami: 6, roomType: '自室', floorMaterial: null, width: 400, depth: 360,
    furniture: [
      { catalogId: 'bookshelfWood', x: 40, y: 50, width: 70, depth: 35 },
      { catalogId: 'bed', x: 235, y: 76, width: 105, depth: 210, rotation: 90, color: 'sky' },
      { catalogId: 'roundRug', x: 125, y: 265, width: 165, depth: 165, color: 'green' },
      { catalogId: 'diningChairWood', x: 265, y: 255, width: 48, depth: 52, color: 'green' },
      { catalogId: 'desk', x: 355, y: 265, width: 80, depth: 65 },
    ],
  },
];

export function getRoomTemplate(id?: string): RoomTemplate | undefined {
  return ROOM_TEMPLATES.find(template => template.id === id);
}

export function templateVertices(template: RoomTemplate): RoomPoint[] {
  return [{ x: 0, y: 0 }, { x: template.width, y: 0 },
    { x: template.width, y: template.depth }, { x: 0, y: template.depth }];
}

export function templateOpenings(template: RoomTemplate): RoomOpening[] {
  const walls = roomWalls(templateVertices(template));
  return template.openings?.map(({ wall, kind, width, position }) =>
    openingOnWall(walls[wall], kind, width, position)) ?? [];
}

export function templateFurniture(template: RoomTemplate): FurniturePlacement[] {
  return template.furniture.map(({ catalogId, x, y, width, depth, rotation, color }, index) => ({
    ...placeFurniture(`${template.id}-${index}`, catalogId, x, y), width, depth, rotation: rotation ?? 0,
    ...(color ? { color } : {}),
  }));
}
