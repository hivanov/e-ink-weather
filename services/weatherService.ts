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

  // Determine preferred units based on locale
  private getUnits(locale: string) {
    const code = (locale.split('-')[1] || '').toUpperCase();
    
    // Countries using Fahrenheit (US, Liberia, Myanmar)
    const useFahrenheit = ['US', 'LR', 'MM'].includes(code);
    
    // Countries using MPH (US, UK, Liberia, Myanmar)
    const useMph = ['US', 'GB', 'LR', 'MM'].includes(code);

    return {
        temperature_unit: useFahrenheit ? 'fahrenheit' : 'celsius',
        wind_speed_unit: useMph ? 'mph' : 'kmh',
        labels: {
            temp: useFahrenheit ? '°F' : '°C',
            speed: useMph ? 'mph' : 'kmh'
        }
    };
  }

  // Public method to retrieve the currently active coordinates (GPS or Resolved Config)
  // This ensures the routing service uses the same "Fixed Location" as the weather.
  async getCurrentCoordinates(configLocation: string, locale: string): Promise<{ lat: number; lng: number; name: string }> {
      if (this.cachedCoords) {
          return this.cachedCoords;
      }
      return this.resolveCoordinates(configLocation, locale);
  }

  // Resolves coordinates based on priority:
  // 1. Browser GPS (if available/allowed)
  // 2. Configured Location (Google Maps Geocoding)
  // 3. Configured Location (Open-Meteo Fallback)
  private async resolveCoordinates(location: string, locale: string): Promise<{ lat: number; lng: number; name: string }> {
      // 1. Try GPS
      try {
        const gpsCoords = await new Promise<{ lat: number; lng: number; name: string } | null>((resolve) => {
            if (!navigator.geolocation) {
                resolve(null);
                return;
            }
            navigator.geolocation.getCurrentPosition(
                async (position) => {
                   const { latitude, longitude } = position.coords;
                   // Reverse geocode to get name if possible, or just use coords
                   let name = "Current Location";
                   // Optional: We could reverse geocode here to get a pretty name for the UI
                   console.log(`[WeatherService] GPS Location found: ${latitude}, ${longitude}`);
                   resolve({ lat: latitude, lng: longitude, name });
                },
                (err) => {
                    console.warn("[WeatherService] GPS permission denied or failed.", err);
                    resolve(null);
                },
                { timeout: 5000 }
            );
        });

        if (gpsCoords) {
             // If we have an API key, let's try to get a pretty name for the GPS coords
             if (this.apiKey) {
                 try {
                     const res = await fetch(`https://maps.googleapis.com/maps/api/geocode/json?latlng=${gpsCoords.lat},${gpsCoords.lng}&key=${this.apiKey}`).then(r => r.json());
                     if (res.results && res.results.length > 0) {
                         gpsCoords.name = res.results[0].formatted_address; // Update name
                     }
                 } catch (e) { /* ignore */ }
             }
             this.cachedCoords = gpsCoords;
             return gpsCoords;
        }
      } catch (e) {
          console.error("GPS check error", e);
      }

      // 2. Try Google Maps Geocoding with Config Location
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

      // 3. Fallback to Open-Meteo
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

  // Fetch AQI from Google Air Quality API
  private async getAirQuality(lat: number, lng: number): Promise<number | undefined> {
      if (!this.apiKey) return undefined;
      
      try {
          console.log(`[WeatherService] Fetching Google Air Quality for ${lat}, ${lng}`);
          const res = await fetch(`https://airquality.googleapis.com/v1/currentConditions:lookup?key=${this.apiKey}`, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ location: { latitude: lat, longitude: lng } })
          }).then(r => r.json());
          
          if (res.indexes && res.indexes.length > 0) {
              // Google AQI is usually returned in the 'aqi' field of the first index
              const aqi = res.indexes[0].aqi; 
              console.log(`[WeatherService] Google AQI: ${aqi}`);
              return aqi;
          }
      } catch (e) {
          console.error("[WeatherService] Google Air Quality API failed", e);
      }
      return undefined;
  }

  // Fetch Pollen data from Google Pollen API
  private async getPollen(lat: number, lng: number): Promise<WeatherData['current']['pollen'] | undefined> {
      if (!this.apiKey) return undefined;

      try {
          console.log(`[WeatherService] Fetching Google Pollen for ${lat}, ${lng}`);
          const res = await fetch(`https://pollen.googleapis.com/v1/forecast:lookup?key=${this.apiKey}&location.latitude=${lat}&location.longitude=${lng}&days=1`, {
             headers: { 'Content-Type': 'application/json' }
          }).then(r => r.json());

          if (res.dailyInfo && res.dailyInfo.length > 0) {
             const today = res.dailyInfo[0];
             const types = today.pollenTypeInfo || [];
             
             // Find the pollen type with the highest index value
             let maxScore = -1;
             let dominantType = "None";
             let category = "Low";

             for (const type of types) {
                 const val = type.indexInfo?.value || 0;
                 if (val > maxScore) {
                     maxScore = val;
                     dominantType = type.code; // e.g., GRASS, TREE, WEED
                     category = type.indexInfo?.category || "Low";
                 }
             }
             
             // Clean up dominant type string
             dominantType = dominantType.charAt(0).toUpperCase() + dominantType.slice(1).toLowerCase();

             return {
                 score: maxScore,
                 category: category,
                 dominantType: dominantType
             };
          }
      } catch (e) {
          console.error("[WeatherService] Google Pollen API failed", e);
      }
      return undefined;
  }

  async getWeather(location: string, locale: string = "en-US"): Promise<WeatherData> {
    try {
        // Step 1: Get Coords (GPS, Google Maps or OpenMeteo)
        // Uses the shared resolve method
        const { lat, lng, name } = await this.resolveCoordinates(location, locale);
        
        // Step 2: Determine Units
        const units = this.getUnits(locale);

        // Step 3: Fetch Weather Data (Open-Meteo)
        // Note: we request the units specifically based on locale.
        const weatherUrl = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lng}&current=temperature_2m,relative_humidity_2m,is_day,weather_code,wind_speed_10m,wind_direction_10m&hourly=temperature_2m,weather_code&daily=weather_code,temperature_2m_max,temperature_2m_min,sunrise,sunset,uv_index_max&timezone=auto&forecast_days=7&temperature_unit=${units.temperature_unit}&wind_speed_unit=${units.wind_speed_unit}`;
        
        const wRes = await fetch(weatherUrl).then(r => r.json());

        if (wRes.error) {
            throw new Error(wRes.reason || "Weather API Error");
        }

        // Step 4: Fetch Environmental Data (Google APIs)
        // Execute in parallel for speed
        const [aqi, pollen] = await Promise.all([
            this.getAirQuality(lat, lng),
            this.getPollen(lat, lng)
        ]);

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
                temp: hourly.temperature_2m[i]
            });
        }

        const forecast = [];
        for(let i=0; i<5; i++) {
            forecast.push({
                day: this.getDayName(daily.time[i], locale),
                temp_max: daily.temperature_2m_max[i],
                temp_min: daily.temperature_2m_min[i],
                condition: this.getCondition(daily.weather_code[i])
            });
        }

        const dirs = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
        const windDir = dirs[Math.round(current.wind_direction_10m / 45) % 8];

        return {
            location_name: name,
            units: {
                temp: units.labels.temp,
                speed: units.labels.speed
            },
            current: {
                temp: current.temperature_2m,
                condition: this.getCondition(current.weather_code),
                is_day: current.is_day, // Pass through is_day (1 or 0)
                humidity: current.relative_humidity_2m,
                wind_speed: current.wind_speed_10m,
                wind_degree: current.wind_direction_10m,
                wind_dir: windDir,
                uv_index: daily.uv_index_max[0],
                aqi: aqi,
                pollen: pollen,
                moon_phase: "Waning Gibbous", 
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