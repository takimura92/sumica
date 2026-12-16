export const furnitureColors = {
  white: '白', black: '黒', gray: 'グレー', brown: '茶色', oak: '薄茶色', sand: 'ベージュ',
  red: '赤', pink: 'ピンク', blue: '青', sky: '水色', green: '緑',
} as const;

export type FurnitureColor = keyof typeof furnitureColors;

export const furnitureCatalog = {
  bed: {
    name: 'ベッド', width: 100, depth: 200, color: 'green',
    image: require('../../../../assets/furniture/2d/bed.png'),
    details: require('../../../../assets/furniture/details/bed.png'),
  },
  desk: {
    name: 'デスク', width: 120, depth: 65, color: 'oak',
    image: require('../../../../assets/furniture/2d/desk.png'),
    details: require('../../../../assets/furniture/details/desk.png'),
  },
  sofa: {
    name: 'ソファ', width: 165, depth: 82, color: 'brown',
    image: require('../../../../assets/furniture/2d/sofa.png'),
    details: require('../../../../assets/furniture/details/sofa.png'),
  },
  tvBlack: {
    name: 'テレビ', width: 110, depth: 25, color: 'black',
    image: require('../../../../assets/furniture/2d/tv-black.png'),
    details: require('../../../../assets/furniture/details/tv-black.png'),
  },
  coffeeTableNatural: {
    name: 'ローテーブル', width: 100, depth: 55, color: 'oak',
    image: require('../../../../assets/furniture/2d/coffee-table-natural.png'),
    details: require('../../../../assets/furniture/details/coffee-table-natural.png'),
  },
  tvStandWood: {
    name: 'テレビ台', width: 130, depth: 40, color: 'oak',
    image: require('../../../../assets/furniture/2d/tv-stand-wood.png'),
    details: require('../../../../assets/furniture/details/tv-stand-wood.png'),
  },
  rugBeige: {
    name: 'ラグ', width: 160, depth: 120, color: 'sand',
    image: require('../../../../assets/furniture/2d/rug-beige.png'),
    details: require('../../../../assets/furniture/details/rug-beige.png'),
  },
  floorLampBlack: {
    name: 'フロアライト', width: 36, depth: 36, color: 'black',
    image: require('../../../../assets/furniture/2d/floor-lamp-black.png'),
    details: require('../../../../assets/furniture/details/floor-lamp-black.png'),
  },
  plantWhite: {
    name: '観葉植物', width: 55, depth: 55, color: 'white',
    image: require('../../../../assets/furniture/2d/plant-white.png'),
    details: require('../../../../assets/furniture/details/plant-white.png'),
  },
  sideTableWood: {
    name: 'サイドテーブル', width: 45, depth: 45, color: 'oak',
    image: require('../../../../assets/furniture/2d/side-table-wood.png'),
    details: require('../../../../assets/furniture/details/side-table-wood.png'),
  },
  diningTableNatural: {
    name: 'ダイニングテーブル', width: 140, depth: 80, color: 'oak',
    image: require('../../../../assets/furniture/2d/dining-table-natural.png'),
    details: require('../../../../assets/furniture/details/dining-table-natural.png'),
  },
  diningChairWood: {
    name: 'ダイニングチェア', width: 48, depth: 52, color: 'oak',
    image: require('../../../../assets/furniture/2d/dining-chair-wood.png'),
    details: require('../../../../assets/furniture/details/dining-chair-wood.png'),
  },
  stoolWood: {
    name: '丸椅子', width: 38, depth: 38, color: 'oak',
    image: require('../../../../assets/furniture/2d/stool-wood.png'),
    details: require('../../../../assets/furniture/details/stool-wood.png'),
  },
  dishCabinetWood: {
    name: '食器棚', width: 95, depth: 43, color: 'oak',
    image: require('../../../../assets/furniture/2d/dish-cabinet-wood.png'),
    details: require('../../../../assets/furniture/details/dish-cabinet-wood.png'),
  },
  refrigeratorWhite: {
    name: '冷蔵庫', width: 68, depth: 72, color: 'white',
    image: require('../../../../assets/furniture/2d/refrigerator-white.png'),
    details: require('../../../../assets/furniture/details/refrigerator-white.png'),
  },
  kitchenCartWhite: {
    name: 'キッチンワゴン', width: 55, depth: 38, color: 'white',
    image: require('../../../../assets/furniture/2d/kitchen-cart-white.png'),
    details: require('../../../../assets/furniture/details/kitchen-cart-white.png'),
  },
  nightstandWood: {
    name: 'ナイトテーブル', width: 45, depth: 40, color: 'oak',
    image: require('../../../../assets/furniture/2d/nightstand-wood.png'),
    details: require('../../../../assets/furniture/details/nightstand-wood.png'),
  },
  dresserWood: {
    name: 'タンス', width: 95, depth: 45, color: 'oak',
    image: require('../../../../assets/furniture/2d/dresser-wood.png'),
    details: require('../../../../assets/furniture/details/dresser-wood.png'),
  },
  wardrobeWood: {
    name: 'クローゼット', width: 120, depth: 58, color: 'oak',
    image: require('../../../../assets/furniture/2d/wardrobe-wood.png'),
    details: require('../../../../assets/furniture/details/wardrobe-wood.png'),
  },
  bookshelfWood: {
    name: '本棚', width: 85, depth: 32, color: 'oak',
    image: require('../../../../assets/furniture/2d/bookshelf-wood.png'),
    details: require('../../../../assets/furniture/details/bookshelf-wood.png'),
  },
  vanityWood: {
    name: 'ドレッサー', width: 80, depth: 42, color: 'oak',
    image: require('../../../../assets/furniture/2d/vanity-wood.png'),
    details: require('../../../../assets/furniture/details/vanity-wood.png'),
  },
  officeChairBlack: {
    name: 'オフィスチェア', width: 64, depth: 64, color: 'black',
    image: require('../../../../assets/furniture/2d/office-chair-black.png'),
    details: require('../../../../assets/furniture/details/office-chair-black.png'),
  },
  deskWagonWhite: {
    name: 'デスクワゴン', width: 40, depth: 49, color: 'white',
    image: require('../../../../assets/furniture/2d/desk-wagon-white.png'),
    details: require('../../../../assets/furniture/details/desk-wagon-white.png'),
  },
  openRackWhite: {
    name: 'オープンラック', width: 90, depth: 36, color: 'white',
    image: require('../../../../assets/furniture/2d/open-rack-white.png'),
    details: require('../../../../assets/furniture/details/open-rack-white.png'),
  },
  shoeCabinetWood: {
    name: '靴箱', width: 80, depth: 37, color: 'oak',
    image: require('../../../../assets/furniture/2d/shoe-cabinet-wood.png'),
    details: require('../../../../assets/furniture/details/shoe-cabinet-wood.png'),
  },
  standingMirrorWood: {
    name: '姿見', width: 45, depth: 34, color: 'oak',
    image: require('../../../../assets/furniture/2d/standing-mirror-wood.png'),
    details: require('../../../../assets/furniture/details/standing-mirror-wood.png'),
  },
  washingMachineWhite: {
    name: '洗濯機', width: 60, depth: 64, color: 'white',
    image: require('../../../../assets/furniture/2d/washing-machine-white.png'),
    details: require('../../../../assets/furniture/details/washing-machine-white.png'),
  },
  washstandWhite: {
    name: '洗面台', width: 75, depth: 52, color: 'white',
    image: require('../../../../assets/furniture/2d/washstand-white.png'),
    details: require('../../../../assets/furniture/details/washstand-white.png'),
  },
  laundryBasketWhite: {
    name: 'ランドリーバスケット', width: 40, depth: 37, color: 'white',
    image: require('../../../../assets/furniture/2d/laundry-basket-white.png'),
    details: require('../../../../assets/furniture/details/laundry-basket-white.png'),
  },
  airPurifierWhite: {
    name: '空気清浄機', width: 37, depth: 27, color: 'white',
    image: require('../../../../assets/furniture/2d/air-purifier-white.png'),
    details: require('../../../../assets/furniture/details/air-purifier-white.png'),
  },
  cornerSofa: {
    name: 'L字ソファ', width: 200, depth: 145, color: 'black',
    image: require('../../../../assets/furniture/2d/corner-sofa.png'),
    details: require('../../../../assets/furniture/details/corner-sofa.png'),
  },
  cornerTable: {
    name: 'L字テーブル', width: 160, depth: 125, color: 'oak',
    image: require('../../../../assets/furniture/2d/corner-table.png'),
    details: require('../../../../assets/furniture/details/corner-table.png'),
  },
  beanBag: {
    name: '丸形クッション', width: 60, depth: 60, color: 'pink',
    image: require('../../../../assets/furniture/2d/round-cushion.png'),
    details: require('../../../../assets/furniture/details/round-cushion.png'),
  },
  bin: {
    name: 'ゴミ箱', width: 32, depth: 32, color: 'white',
    image: require('../../../../assets/furniture/2d/bin.png'),
    details: require('../../../../assets/furniture/details/bin.png'),
  },
  roundRug: {
    name: '丸形カーペット', width: 150, depth: 150, color: 'white',
    image: require('../../../../assets/furniture/2d/round-rug.png'),
    details: require('../../../../assets/furniture/details/round-rug.png'),
  },
} as const;

export type CatalogId = keyof typeof furnitureCatalog;

export function orderFurnitureLayers(items: FurniturePlacement[]) {
  return items.slice().sort((a, b) => Number(isRug(b.catalog_id)) - Number(isRug(a.catalog_id)));
}

export function isRug(id: CatalogId) {
  return id === 'roundRug' || id === 'rugBeige';
}

export type FurniturePlacement = {
  id: string;
  catalog_id: CatalogId;
  name: string;
  color: FurnitureColor;
  x: number;
  y: number;
  width: number;
  depth: number;
  rotation: number;
};

export function placeFurniture(id: string, catalog_id: CatalogId, x: number, y: number): FurniturePlacement {
  const { name, width, depth, color } = furnitureCatalog[catalog_id];
  return { id, catalog_id, name, color, x, y, width, depth, rotation: 0 };
}
