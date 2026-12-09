export type Region = {
  id: string;
  prefecture: string;
  municipality: string;
  latitude: number;
  longitude: number;
};

export type OutdoorWeather = {
  temperatureCelsius: number;
  humidityPercent: number;
  measuredAt: string;
  fetchedAt: string;
};
