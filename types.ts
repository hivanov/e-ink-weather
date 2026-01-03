export interface HourlyForecast {
  time: string; // e.g., "14:00"
  temp_c: number;
}

export interface WeatherData {
  location_name?: string; // Localized location name
  current: {
    temp_c: number;
    condition: string;
    humidity: number; // percentage as number
    wind_kph: number;
    wind_degree: number; // 0-360
    wind_dir: string; // e.g., "NW"
    uv_index: number;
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
    temp_max_c: number;
    temp_min_c: number;
    condition: string;
  }>;
}

export interface CalendarEvent {
  id: string;
  title: string;
  startTime: string; // ISO string
  endTime: string;   // ISO string
  isAllDay?: boolean;
}

export interface AppConfig {
  gmail_account: string; // Used as fallback if no user name found
  weather_location: string;
  weather_station_id?: string;
  refresh_interval_minutes: number;
  language?: string;
  google_client_id?: string;
  google_client_secret?: string;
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