const neutral = { value: 'その他', image: require('../../../../assets/flooring/other.png'), repeat: 128 };
const materials = [
  { value: 'フローリング', image: require('../../../../assets/flooring/wood.png'), repeat: 144 },
  { value: '畳', image: require('../../../../assets/flooring/tatami.png'), repeat: 180 },
  { value: 'カーペット', image: require('../../../../assets/flooring/carpet.png'), repeat: 160 },
  { value: 'クッションフロア', image: require('../../../../assets/flooring/vinyl.png'), repeat: 196 },
  { value: 'タイル', image: require('../../../../assets/flooring/tile.png'), repeat: 192 },
  neutral,
];

export const defaultFloorMaterial = materials[0].value;
export const floorOptions = [
  ...materials.map(({ value, image }) => ({ value, label: value, image })),
  { value: '', label: '不明', image: neutral.image },
];

export function flooringFor(value?: string | null) {
  return materials.find(material => material.value === value) ?? neutral;
}
