export type RegionCoordinates = {
  prefecture: string;
  city: string;
  latitude: number;
  longitude: number;
};

export type OutdoorWeather = {
  temperatureCelsius: number;
  humidityPercent: number;
};
