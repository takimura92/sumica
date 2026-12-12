export type Region = {
  id: string;
  prefecture: string;
  municipality: string;
  municipality_code: string;
};

export type OutdoorWeather = {
  temperatureCelsius: number;
  humidityPercent: number;
  measuredAt: string;
  fetchedAt: string;
};
