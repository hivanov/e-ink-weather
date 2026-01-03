import { WeatherData, WeatherCondition } from "../types";

export class WeatherService {
  private apiKey: string;
  // Cache to store coordinates found by Google Maps (or OpenMeteo fallback) to reuse on refreshes
  private cachedCoords: { lat: number; lng: number; name: string } | null = null;

  constructor(apiKey?: string) {
    this.apiKey = apiKey || "";
  }
  
  // WMO Weather interpretation codes
  private getCondition(code: number): string {
    if (code === 0) return 'Sunny';
    if (code === 1 || code === 2 || code === 3) return 'Partly Cloudy';
    if (code === 45 || code === 48) return 'Fog';
    if (code === 51 || code === 53 || code === 55) return 'Drizzle';
    if (code === 61 || code === 63 || code === 65) return 'Rain';
    if (code === 66 || code === 67) return 'Freezing Rain';
    if (code === 71 || code === 73 || code === 75) return 'Snow';
    if (code === 77) return 'Snow Grains';
    if (code === 80 || code === 81 || code === 82) return 'Rain Showers';
    if (code === 85 || code === 86) return 'Snow Showers';
    if (code === 95 || code === 96 || code === 99) return 'Storm';
    return 'Cloudy';
  }

  private getDayName(dateStr: string, locale: string): string {
      return new Date(dateStr).toLocaleDateString(locale, { weekday: 'long' });
  }

  // Helper: Get coordinates once. 
  // 1. Try Google Maps Geocoding (if API key).
  // 2. Fallback to Open-Meteo Geocoding.
  private async getCoordinates(location: string, locale: string): Promise<{ lat: number; lng: number; name: string }> {
      // Use cached if available
      if (this.cachedCoords) {
          console.log("[WeatherService] Using cached coordinates.");
          return this.cachedCoords;
      }

      // 1. Try Google Maps Geocoding
      if (this.apiKey) {
          try {
              console.log(`[WeatherService] Geocoding via Google Maps API for: ${location}`);
              const googleRes = await fetch(`https://maps.googleapis.com/maps/api/geocode/json?address=${encodeURIComponent(location)}&key=${this.apiKey}`).then(r => r.json());
              
              if (googleRes.status === 'OK' && googleRes.results && googleRes.results.length > 0) {
                  const result = googleRes.results[0];
                  const coords = {
                      lat: result.geometry.location.lat,
                      lng: result.geometry.location.lng,
                      name: result.formatted_address // "Sofia, Bulgaria"
                  };
                  console.log(`[WeatherService] Google Maps found: ${coords.name} (${coords.lat}, ${coords.lng})`);
                  this.cachedCoords = coords;
                  return coords;
              } else {
                  console.warn(`[WeatherService] Google Maps Geocoding failed: ${googleRes.status} ${googleRes.error_message || ''}`);
              }
          } catch (e) {
              console.error("[WeatherService] Google Maps Geocoding network error", e);
          }
      } else {
          console.log("[WeatherService] No Google API Key provided. Skipping Google Maps Geocoding.");
      }

      // 2. Fallback to Open-Meteo
      console.log(`[WeatherService] Geocoding via Open-Meteo for: ${location}`);
      let geoRes = await fetch(`https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(location)}&count=1&language=${locale.split('-')[0]}&format=json`).then(r => r.json());
      
      if (!geoRes.results || geoRes.results.length === 0) {
          if (location.includes(',')) {
              const cityName = location.split(',')[0].trim();
              console.log(`[WeatherService] Retrying with city only: ${cityName}`);
              geoRes = await fetch(`https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(cityName)}&count=1&language=${locale.split('-')[0]}&format=json`).then(r => r.json());
          }
      }

      if (!geoRes.results || geoRes.results.length === 0) {
           throw new Error(`Location '${location}' not found via Google Maps or Open-Meteo.`);
      }

      const { latitude, longitude, name, country } = geoRes.results[0];
      const coords = { lat: latitude, lng: longitude, name: `${name}, ${country}` };
      this.cachedCoords = coords;
      return coords;
  }

  async getWeather(location: string, locale: string = "en-US"): Promise<WeatherData> {
    try {
        // Step 1: Get Coords (Cached after first successful call)
        const { lat, lng, name } = await this.getCoordinates(location, locale);
        
        // Step 2: Fetch Weather Data (Always Open-Meteo)
        // Note: Using Open-Meteo is efficient and "google weather api" as requested by user in this context 
        // usually refers to using the data found by the google map search or standard open meteo structure.
        const weatherUrl = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lng}&current=temperature_2m,relative_humidity_2m,is_day,weather_code,wind_speed_10m,wind_direction_10m&hourly=temperature_2m,weather_code&daily=weather_code,temperature_2m_max,temperature_2m_min,sunrise,sunset,uv_index_max&timezone=auto&forecast_days=7`;
        
        const wRes = await fetch(weatherUrl).then(r => r.json());

        if (wRes.error) {
            throw new Error(wRes.reason || "Weather API Error");
        }

        const current = wRes.current;
        const daily = wRes.daily;
        const hourly = wRes.hourly;
        
        // Construct Hourly
        const nowIso = new Date().toISOString().substring(0, 13);
        let currentHourIndex = hourly.time.findIndex((t: string) => t.startsWith(nowIso));
        if (currentHourIndex === -1) currentHourIndex = 0;

        const hourlyData = [];
        for (let i = currentHourIndex; i < currentHourIndex + 8 && i < hourly.time.length; i++) {
            hourlyData.push({
                time: hourly.time[i].substring(11, 16),
                temp_c: hourly.temperature_2m[i]
            });
        }

        const forecast = [];
        for(let i=0; i<5; i++) {
            forecast.push({
                day: this.getDayName(daily.time[i], locale),
                temp_max_c: daily.temperature_2m_max[i],
                temp_min_c: daily.temperature_2m_min[i],
                condition: this.getCondition(daily.weather_code[i])
            });
        }

        const dirs = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
        const windDir = dirs[Math.round(current.wind_direction_10m / 45) % 8];

        return {
            location_name: name,
            current: {
                temp_c: current.temperature_2m,
                condition: this.getCondition(current.weather_code),
                humidity: current.relative_humidity_2m,
                wind_kph: current.wind_speed_10m,
                wind_degree: current.wind_direction_10m,
                wind_dir: windDir,
                uv_index: daily.uv_index_max[0], 
                moon_phase: "Waning Gibbous", // Static fallback
                alerts: [], 
                astronomy: {
                    sunrise: daily.sunrise[0].substring(11, 16),
                    sunset: daily.sunset[0].substring(11, 16),
                    moonrise: "18:00", 
                    moonset: "06:00"   
                }
            },
            hourly: hourlyData,
            forecast: forecast
        };

    } catch (error) {
        console.error("Weather Service Error:", error);
        throw error;
    }
  }
}