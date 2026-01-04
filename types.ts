export interface HourlyForecast {
  time: string; // e.g., "14:00"
  temp: number; // Value in current unit
}

export interface WeatherData {
  location_name?: string; // Localized location name
  units: {
    temp: string; // "°C" or "°F"
    speed: string; // "km/h" or "mph"
  };
  current: {
    temp: number;
    condition: string;
    is_day?: number; // 1 for Day, 0 for Night
    humidity: number; // percentage as number
    wind_speed: number;
    wind_degree: number; // 0-360
    wind_dir: string; // e.g., "NW"
    uv_index: number;
    aqi?: number; // Air Quality Index from Google
    pollen?: {
      score: number; // 0-5 usually
      category: string; // "Low", "High"
      dominantType: string; // "Grass", "Tree", "Weed"
    };
    moon_phase: string;
    alerts: string[]; // List of short alert strings e.g. "High Wind"
    astronomy: {
      sunrise: string; // HH:MM
      sunset: string;  // HH:MM
      moonrise: string; // HH:MM
      moonset: string;  // HH:MM
    };
  };
  hourly: HourlyForecast[];
  forecast: Array<{
    day: string;
    temp_max: number;
    temp_min: number;
    condition: string;
  }>;
}

export enum TravelMode {
  WALK = 'WALK',
  DRIVE = 'DRIVE',
  TRANSIT = 'TRANSIT'
}

export interface TravelInfo {
  mode: TravelMode;
  durationSeconds: number;
  leaveTime: Date;
  arrivalTime: Date; // The calculated arrival time (event start - buffer)
  bufferMinutes: number;
  distanceMeters: number;
}

export interface CalendarEvent {
  id: string;
  title: string;
  startTime: string; // ISO string
  endTime: string;   // ISO string
  location?: string;
  isAllDay?: boolean;
  travel?: TravelInfo;
}

export interface AppConfig {
  weather_location: string;
  weather_station_id?: string;
  refresh_interval_minutes: number;
  google_client_id?: string;
  google_client_secret?: string;
  google_api_key?: string;
}

export enum WeatherCondition {
  Sunny = 'Sunny',
  Cloudy = 'Cloudy',
  Rain = 'Rain',
  Snow = 'Snow',
  Storm = 'Storm',
  PartlyCloudy = 'Partly Cloudy',
  Clear = 'Clear',
  Fog = 'Fog',
}