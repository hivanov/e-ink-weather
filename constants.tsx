import React from 'react';
import WbSunny from '@mui/icons-material/WbSunny';
import Cloud from '@mui/icons-material/Cloud';
import AcUnit from '@mui/icons-material/AcUnit'; // Snow
import CalendarToday from '@mui/icons-material/CalendarToday';
import Settings from '@mui/icons-material/Settings';
import WaterDrop from '@mui/icons-material/WaterDrop'; // Humidity
import Air from '@mui/icons-material/Air'; // Wind
import Explore from '@mui/icons-material/Explore'; // Compass
import DarkMode from '@mui/icons-material/DarkMode'; // Moon
import Warning from '@mui/icons-material/Warning'; // Alert
import Brightness7 from '@mui/icons-material/Brightness7'; // UV (Sun)
import NorthEast from '@mui/icons-material/NorthEast'; // Rise
import SouthWest from '@mui/icons-material/SouthWest'; // Set
import Spa from '@mui/icons-material/Spa'; // Leaf/AQI
import FilterVintage from '@mui/icons-material/FilterVintage'; // Flower/Pollen
import Thunderstorm from '@mui/icons-material/Thunderstorm';
import Cyclone from '@mui/icons-material/Cyclone';
import DirectionsWalk from '@mui/icons-material/DirectionsWalk';
import DirectionsCar from '@mui/icons-material/DirectionsCar';
import DirectionsBus from '@mui/icons-material/DirectionsBus';

export const DEFAULT_CONFIG_YAML = `
# E-Ink Dashboard Configuration
weather_location: "Sofia, Bulgaria"
weather_station_id: "auto"
refresh_interval_minutes: 15
google_api_key: ""
google_client_id: "" 
google_client_secret: "" # Not required for Implicit Flow
`.trim();

// Custom Rain Icon
const RainIcon = (props: React.SVGProps<SVGSVGElement>) => (
  <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor" {...props}>
    <path d="M19.35 10.04C18.67 6.59 15.64 4 12 4 9.11 4 6.6 5.64 5.35 8.04 2.34 8.36 0 10.91 0 14c0 3.31 2.69 6 6 6h13c2.76 0 5-2.24 5-5 0-2.64-2.05-4.78-4.65-4.96zM10 17l-2 3H6l2-3h2zm4 0l-2 3h-2l2-3h2zm4 0l-2 3h-2l2-3h2z"/>
  </svg>
);

// Custom Hail Icon (Cloud + Ice balls)
const HailIcon = (props: React.SVGProps<SVGSVGElement>) => (
  <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor" {...props}>
    <path d="M19.35 10.04C18.67 6.59 15.64 4 12 4 9.11 4 6.6 5.64 5.35 8.04 2.34 8.36 0 10.91 0 14c0 3.31 2.69 6 6 6h13c2.76 0 5-2.24 5-5 0-2.64-2.05-4.78-4.65-4.96zM10 16c-1.1 0-2 .9-2 2s.9 2 2 2 2-.9 2-2-.9-2-2-2zm-4 0c-1.1 0-2 .9-2 2s.9 2 2 2 2-.9 2-2-.9-2-2-2zm8 0c-1.1 0-2 .9-2 2s.9 2 2 2 2-.9 2-2-.9-2-2-2z"/>
  </svg>
);

// Custom Sleet Icon (Cloud + Rain + Snow)
const SleetIcon = (props: React.SVGProps<SVGSVGElement>) => (
  <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor" {...props}>
     <path d="M19.35 10.04C18.67 6.59 15.64 4 12 4 9.11 4 6.6 5.64 5.35 8.04 2.34 8.36 0 10.91 0 14c0 3.31 2.69 6 6 6h13c2.76 0 5-2.24 5-5 0-2.64-2.05-4.78-4.65-4.96z"/>
     {/* Rain Drop */}
     <path d="M7.5 17l-1.5 2.5h-1l1.5-2.5h1z" />
     {/* Snowflake simplified */}
     <path d="M13.5 16l-1 1.73-1-1.73h-2l1.73 3-1.73 3h2l1-1.73 1 1.73h2l-1.73-3 1.73-3h-2z" />
  </svg>
);

// Partly Cloudy Day (Sun + Cloud)
const PartlyCloudyDayIcon = (props: React.SVGProps<SVGSVGElement>) => (
  <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor" {...props}>
    <path d="M6.76 4.84l-1.8-1.79-1.41 1.41 1.79 1.79 1.42-1.41zM4 10.5H1v2h3v-2zm9-9.12v2.76C12.44 4.04 11.75 4 11 4c-3.13 0-5.84 1.81-7.11 4.46l2.1 1.05C7.03 7.85 8.87 6.8 11 6.8c1.68 0 3.16.8 4.14 2H15c0-1.84.5-3.56 1.34-5.06l-.52-.28C14.86 2.39 13.96 1.8 13 1.38z"/>
    <path d="M19.35 10.04C18.67 6.59 15.64 4 12 4 9.11 4 6.6 5.64 5.35 8.04 2.34 8.36 0 10.91 0 14c0 3.31 2.69 6 6 6h13c2.76 0 5-2.24 5-5 0-2.64-2.05-4.78-4.65-4.96z" fillOpacity="0.8"/>
  </svg>
);

// Partly Cloudy Night (Moon + Cloud)
const PartlyCloudyNightIcon = (props: React.SVGProps<SVGSVGElement>) => (
  <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor" {...props}>
    {/* Moon behind */}
    <path d="M12.1 5.4c-.07.45-.1.92-.1 1.4 0 4.97 4.03 9 9 9 .48 0 .95-.03 1.4-.1C21.49 19.31 18.52 22 15 22c-4.97 0-9-4.03-9-9 0-3.52 2.69-6.49 6.1-7.6z" opacity="0.6"/>
    {/* Cloud overlay */}
    <path d="M19.35 10.04C18.67 6.59 15.64 4 12 4 9.11 4 6.6 5.64 5.35 8.04 2.34 8.36 0 10.91 0 14c0 3.31 2.69 6 6 6h13c2.76 0 5-2.24 5-5 0-2.64-2.05-4.78-4.65-4.96z"/>
  </svg>
);

// Fog / Mist
const FogIcon = (props: React.SVGProps<SVGSVGElement>) => (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor" {...props}>
      <path d="M19.35 10.04C18.67 6.59 15.64 4 12 4 9.11 4 6.6 5.64 5.35 8.04 2.34 8.36 0 10.91 0 14c0 3.31 2.69 6 6 6h13c2.76 0 5-2.24 5-5 0-2.64-2.05-4.78-4.65-4.96z" opacity="0.5"/>
      <path d="M1 18h22v2H1zm0-3h22v2H1z"/> 
    </svg>
);

// Clear Night (Stars + Moon)
const ClearNightIcon = (props: React.SVGProps<SVGSVGElement>) => (
  <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor" {...props}>
     <path d="M12 3c-4.97 0-9 4.03-9 9s4.03 9 9 9 9-4.03 9-9c0-.46-.04-.92-.1-1.36-.98 1.37-2.58 2.26-4.4 2.26-3.03 0-5.5-2.47-5.5-5.5 0-1.82.89-3.42 2.26-4.4C12.92 3.04 12.46 3 12 3z"/>
     <circle cx="17" cy="6" r="1"/>
     <circle cx="21" cy="9" r="1"/>
     <circle cx="5" cy="5" r="1"/>
  </svg>
);

// Windy
const WindyIcon = (props: React.SVGProps<SVGSVGElement>) => (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor" {...props}>
       <path d="M6 2c-1.1 0-2 .9-2 2s.9 2 2 2 2-.9 2-2-.9-2-2-2zm10.5 4c-1.93 0-3.5 1.57-3.5 3.5S14.57 13 16.5 13 20 11.43 20 9.5 18.43 6 16.5 6zM6 13c-1.1 0-2 .9-2 2s.9 2 2 2 2-.9 2-2-.9-2-2-2zm13 1c-1.1 0-2 .9-2 2s.9 2 2 2 2-.9 2-2-.9-2-2-2zM3 8h10v2H3V8zm0 6h9v2H3v-2zm0 6h15v2H3v-2z"/>
    </svg>
);

// Navigation/Compass Arrow pointing North (Up)
const WindDirectionIcon = (props: React.SVGProps<SVGSVGElement>) => (
  <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor" {...props}>
    <path d="M12 2L4.5 20.29L5.21 21L12 18L18.79 21L19.5 20.29L12 2Z" />
  </svg>
);

// Mapping to Icons
export const Icons = {
  Sun: WbSunny,
  Cloud: Cloud,
  Rain: RainIcon,
  Snow: AcUnit,
  Thunderstorm: Thunderstorm,
  Cyclone: Cyclone,
  Hail: HailIcon,
  Sleet: SleetIcon,
  PartlyCloudyDay: PartlyCloudyDayIcon,
  PartlyCloudyNight: PartlyCloudyNightIcon,
  Fog: FogIcon,
  ClearNight: ClearNightIcon,
  Windy: WindyIcon,
  Calendar: CalendarToday,
  Settings: Settings,
  Humidity: WaterDrop,
  Wind: Air,
  Compass: Explore,
  WindDirection: WindDirectionIcon, 
  Moon: DarkMode,
  Alert: Warning,
  UV: Brightness7,
  AstroRise: NorthEast,
  AstroSet: SouthWest,
  Leaf: Spa,
  Pollen: FilterVintage,
  Walk: DirectionsWalk,
  Car: DirectionsCar,
  Transit: DirectionsBus
};