import { getJson } from '../util.js';

/** Météo Open-Meteo : gratuite, sans clé ni compte. */
export default {
  id: 'weather',
  every: 20 * 60 * 1000,
  enabled: (cfg) => cfg.weather?.latitude != null && cfg.weather?.longitude != null,

  async run({ cfg }) {
    const w = cfg.weather;
    const q = new URLSearchParams({
      latitude: w.latitude,
      longitude: w.longitude,
      current: 'temperature_2m,apparent_temperature,relative_humidity_2m,weather_code,wind_speed_10m,is_day',
      daily: 'weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max',
      timezone: cfg.timezone,
      forecast_days: '5',
    });
    const j = await getJson(`https://api.open-meteo.com/v1/forecast?${q}`);
    return {
      city: w.city || '',
      now: {
        temp: j.current?.temperature_2m,
        feels: j.current?.apparent_temperature,
        humidity: j.current?.relative_humidity_2m,
        wind: j.current?.wind_speed_10m,
        code: j.current?.weather_code,
        day: j.current?.is_day === 1,
      },
      days: (j.daily?.time || []).map((day, i) => ({
        day,
        code: j.daily.weather_code[i],
        max: j.daily.temperature_2m_max[i],
        min: j.daily.temperature_2m_min[i],
        rain: j.daily.precipitation_probability_max?.[i] ?? null,
      })),
    };
  },
};
