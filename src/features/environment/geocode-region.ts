import type { RegionCoordinates } from './types';

type GsiFeature = {
  geometry?: { coordinates?: unknown };
  properties?: { title?: unknown };
};

export class RegionLookupError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'RegionLookupError';
  }
}

function isFeature(value: unknown): value is GsiFeature {
  return typeof value === 'object' && value !== null;
}

export async function geocodeRegion(prefecture: string, city: string): Promise<RegionCoordinates> {
  const trimmedPrefecture = prefecture.trim();
  const trimmedCity = city.trim();
  const address = `${trimmedPrefecture}${trimmedCity}`;
  const url = `https://msearch.gsi.go.jp/address-search/AddressSearch?q=${encodeURIComponent(address)}`;

  let response: Response;
  try {
    response = await fetch(url);
  } catch {
    throw new RegionLookupError('地域情報に接続できませんでした。通信環境を確認して再試行してください。');
  }
  if (!response.ok) {
    throw new RegionLookupError('地域情報の取得に失敗しました。時間をおいて再試行してください。');
  }

  let data: unknown;
  try {
    data = await response.json();
  } catch {
    throw new RegionLookupError('地域情報の応答を読み取れませんでした。再試行してください。');
  }
  if (!Array.isArray(data)) {
    throw new RegionLookupError('地域情報の応答形式が正しくありません。再試行してください。');
  }
  if (data.length === 0) {
    throw new RegionLookupError('地域が見つかりませんでした。都道府県と市区町村を確認してください。');
  }
  if (data.some((feature) => !isFeature(feature) || typeof feature.properties?.title !== 'string')) {
    throw new RegionLookupError('地域情報の応答形式が正しくありません。再試行してください。');
  }

  const exactMatches = data.filter(
    (feature): feature is GsiFeature =>
      isFeature(feature) && feature.properties?.title === address,
  );
  if (exactMatches.length !== 1) {
    throw new RegionLookupError('地域を一意に特定できませんでした。都道府県と市区町村を確認してください。');
  }

  const coordinates = exactMatches[0].geometry?.coordinates;
  if (!Array.isArray(coordinates) || coordinates.length < 2) {
    throw new RegionLookupError('地域の座標が見つかりませんでした。入力内容を確認してください。');
  }
  const [longitude, latitude] = coordinates;
  if (
    typeof latitude !== 'number' ||
    typeof longitude !== 'number' ||
    !Number.isFinite(latitude) ||
    !Number.isFinite(longitude) ||
    latitude < -90 || latitude > 90 || longitude < -180 || longitude > 180
  ) {
    throw new RegionLookupError('地域の座標形式が正しくありません。再試行してください。');
  }

  return { prefecture: trimmedPrefecture, city: trimmedCity, latitude, longitude };
}
