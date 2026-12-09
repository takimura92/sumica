export const furnitureCatalog = {
  bed: { name: 'ベッド', width: 100, depth: 200, image: require('../../../../assets/furniture/2d/bed.png') },
  desk: { name: 'デスク', width: 120, depth: 65, image: require('../../../../assets/furniture/2d/desk.png') },
  sofa: { name: 'ソファ', width: 165, depth: 82, image: require('../../../../assets/furniture/2d/sofa.png') },
} as const;

export type CatalogId = keyof typeof furnitureCatalog;

export type FurniturePlacement = {
  id: string;
  catalog_id: CatalogId;
  name: string;
  x: number;
  y: number;
  width: number;
  depth: number;
  rotation: number;
};

export function placeFurniture(id: string, catalog_id: CatalogId, x: number, y: number): FurniturePlacement {
  const { name, width, depth } = furnitureCatalog[catalog_id];
  return { id, catalog_id, name, x, y, width, depth, rotation: 0 };
}
