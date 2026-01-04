import React, { useEffect, useState, useCallback, useRef } from 'react';
import { WeatherWidget } from './components/WeatherWidget';
import { CalendarWidget } from './components/CalendarWidget';
import { DEFAULT_CONFIG_YAML, Icons } from './constants';
import { parseConfig } from './utils/parser';
import { WeatherService } from './services/weatherService';
import { CalendarService } from './services/calendarService';
import { RoutingService } from './services/routingService';
import { AppConfig, CalendarEvent, WeatherData } from './types';
import { getTranslation } from './utils/i18n';

// Mock Data Generators (Fallback)
const generateMockEvents = (): CalendarEvent[] => {
  const now = new Date();
  const event1Start = new Date(now); event1Start.setHours(10, 0, 0);
  const event1End = new Date(now); event1End.setHours(10, 30, 0);
  return [
    { 
      id: '1', 
      title: 'Daily Standup (Mock)', 
      startTime: event1Start.toISOString(), 
      endTime: event1End.toISOString(),
      location: "Alexander Nevsky Cathedral, Sofia" // Added location to trigger routing logic
    }
  ];
};

const App: React.FC = () => {
  const [configStr, setConfigStr] = useState(DEFAULT_CONFIG_YAML);
  const [config, setConfig] = useState<AppConfig>(parseConfig(DEFAULT_CONFIG_YAML));
  
  const [weatherData, setWeatherData] = useState<WeatherData | null>(null);
  const [loadingWeather, setLoadingWeather] = useState(false);
  const [weatherError, setWeatherError] = useState<string | null>(null);

  const [events, setEvents] = useState<CalendarEvent[]>([]);
  const [nextEvent, setNextEvent] = useState<CalendarEvent | null>(null);
  
  // User name defaults to 'User', updated after sign in
  const [userName, setUserName] = useState<string>("User");
  
  // Locale defaults to browser preference or 'en-US', updated after sign in
  const [locale, setLocale] = useState<string>(navigator.language || 'en-US');
  
  const [showConfig, setShowConfig] = useState(false);
  const [isCalendarAuthenticated, setIsCalendarAuthenticated] = useState(false);
  
  const calendarServiceRef = useRef<CalendarService | null>(null);
  // Persist weather service to keep cached coordinates
  const weatherServiceRef = useRef<WeatherService | null>(null);
  const routingServiceRef = useRef<RoutingService | null>(null);

  const weatherIntervalRef = useRef<any>(null);
  const calendarIntervalRef = useRef<any>(null);

  // Fetch Weather using WeatherService (Google Maps Geo + Open-Meteo)
  const fetchWeather = useCallback(async () => {
    // Prefer config key, fallback to env key
    const currentKey = config.google_api_key || process.env.API_KEY;
    if (!weatherServiceRef.current) {
        weatherServiceRef.current = new WeatherService(currentKey);
    }
    
    setLoadingWeather(true);
    setWeatherError(null);
    try {
      const data = await weatherServiceRef.current.getWeather(config.weather_location, locale);
      setWeatherData(data);
    } catch (err: any) {
      console.error("Weather Fetch Error:", err);
      setWeatherError(err.message || "Failed to load weather");
    } finally {
      setLoadingWeather(false);
    }
  }, [config.weather_location, config.google_api_key, locale]);

  // Fetch Calendar
  const fetchCalendar = useCallback(async () => {
    if (isCalendarAuthenticated && calendarServiceRef.current) {
        try {
            const { events, nextEvent } = await calendarServiceRef.current.getEvents();
            setEvents(events);
            setNextEvent(nextEvent);
        } catch (e) {
            console.error("Calendar fetch failed", e);
        }
    } else {
        // Fallback or empty
        setEvents(generateMockEvents());
    }
  }, [isCalendarAuthenticated]);

  // Fetch Routes for Events with Locations
  // This depends on both Weather (for Origin coords) and Events (for Destinations)
  useEffect(() => {
    const fetchRoutes = async () => {
        if (!weatherServiceRef.current || events.length === 0) {
            console.log("[App] Skipping fetchRoutes: No weather service or no events.");
            return;
        }
        
        // Prefer config key, fallback to env key
        const apiKey = config.google_api_key || process.env.API_KEY;
        if (!apiKey) {
             console.warn("[App] API Key missing, skipping routing.");
             return;
        }

        if (!routingServiceRef.current) {
            routingServiceRef.current = new RoutingService(apiKey);
        }

        console.log("[App] Starting fetchRoutes...");

        // Get Current Fixed Location from WeatherService (GPS or Config)
        const origin = await weatherServiceRef.current.getCurrentCoordinates(config.weather_location, locale);
        console.log(`[App] Origin for Routing: ${origin.lat}, ${origin.lng} (${origin.name})`);

        // Filter events that have location and no travel info yet
        // Also include nextEvent if it exists
        const allEvents = [...events];
        if (nextEvent) {
             const exists = allEvents.find(e => e.id === nextEvent.id);
             if (!exists) allEvents.push(nextEvent);
        }

        let hasUpdates = false;
        const updatedEvents = await Promise.all(events.map(async (evt) => {
            if (evt.location && !evt.travel) {
                console.log(`[App] Fetching travel info for event: ${evt.title} at ${evt.location}`);
                const info = await routingServiceRef.current!.getTravelInfo(origin, evt.location, new Date(evt.startTime));
                if (info) {
                    hasUpdates = true;
                    return { ...evt, travel: info };
                }
            }
            return evt;
        }));

        if (hasUpdates) {
            console.log("Updating events with travel info", updatedEvents);
            setEvents(updatedEvents);
        } else {
            console.log("[App] No travel updates needed or found.");
        }

        // Handle Next Event separately if needed (if it wasn't part of the main list)
        if (nextEvent) {
            // If nextEvent was in the list, updatedEvents has the new version, we should sync it
            const updatedNext = updatedEvents.find(e => e.id === nextEvent.id);
            if (updatedNext && updatedNext.travel && !nextEvent.travel) {
                setNextEvent(updatedNext);
            } else if (nextEvent.location && !nextEvent.travel) {
                 console.log(`[App] Fetching travel info for nextEvent: ${nextEvent.title}`);
                 // It wasn't in the main list, fetch explicitly
                 const info = await routingServiceRef.current!.getTravelInfo(origin, nextEvent.location, new Date(nextEvent.startTime));
                 if (info) setNextEvent({ ...nextEvent, travel: info });
            }
        }
    };

    // Run when weather data is available (for origin) and when event lists change
    if (weatherData) {
        fetchRoutes();
    } else {
        console.log("[App] Waiting for weather data before routing...");
    }

  }, [events, nextEvent, weatherData, config.weather_location, config.google_api_key, locale]); 

  // Initial Fetch & Background Processes
  useEffect(() => {
    // Initial calls
    fetchWeather();
    fetchCalendar();

    // Weather Interval
    if (weatherIntervalRef.current) clearInterval(weatherIntervalRef.current);
    weatherIntervalRef.current = setInterval(() => {
        fetchWeather();
    }, config.refresh_interval_minutes * 60 * 1000);

    // Calendar Interval
    if (calendarIntervalRef.current) clearInterval(calendarIntervalRef.current);
    calendarIntervalRef.current = setInterval(() => {
        fetchCalendar();
    }, 60 * 1000);

    return () => {
        if (weatherIntervalRef.current) clearInterval(weatherIntervalRef.current);
        if (calendarIntervalRef.current) clearInterval(calendarIntervalRef.current);
    };
  }, [fetchWeather, fetchCalendar, config.refresh_interval_minutes]);

  // Handle Google Sign In
  const handleGoogleSignIn = async () => {
      if (!config.google_client_id) {
          alert("Please add 'google_client_id' to the Configuration first.");
          setShowConfig(true);
          return;
      }

      if (!calendarServiceRef.current) {
          calendarServiceRef.current = new CalendarService(config.google_client_id, config.google_client_secret);
          await calendarServiceRef.current.init();
      }

      try {
          const { name, locale: userLocale } = await calendarServiceRef.current.signIn();
          setUserName(name);
          if (userLocale) {
            setLocale(userLocale);
          }
          setIsCalendarAuthenticated(true);
          // Fetch immediately
          const { events, nextEvent } = await calendarServiceRef.current.getEvents();
          setEvents(events);
          setNextEvent(nextEvent);
      } catch (e) {
          console.error("Sign in failed", e);
          alert("Sign in failed. Check console for details. Common cause: Origin mismatch in GCP Console.");
      }
  };

  const handleConfigSave = () => {
      const newConfig = parseConfig(configStr);
      setConfig(newConfig);
      setShowConfig(false);
      // Determine if we need to reset auth if client ID changed
      if (newConfig.google_client_id !== config.google_client_id || newConfig.google_client_secret !== config.google_client_secret) {
          setIsCalendarAuthenticated(false);
          calendarServiceRef.current = null;
      }
      // Reset weather service to force re-geocoding if location might have changed
      weatherServiceRef.current = null;
      // Reset routing service if key changed
      routingServiceRef.current = null;
  };

  return (
    <div className="h-screen w-screen bg-white text-black overflow-hidden flex flex-col font-sans relative">
      
      {/* Config Button */}
      <button 
        onClick={() => setShowConfig(true)}
        className="absolute top-2 right-2 z-50 p-2 opacity-10 hover:opacity-100 transition-opacity"
      >
        <Icons.Settings className="w-6 h-6" />
      </button>

      {/* Main Layout */}
      <div className="flex-1 flex flex-row">
        {/* Left: Weather */}
        <div className="w-[45%] h-full">
            <WeatherWidget 
                data={weatherData} 
                location={config.weather_location} 
                loading={loadingWeather}
                locale={locale}
            />
            {weatherError && (
                <div className="absolute bottom-4 left-4 text-red-600 bg-white border border-red-600 p-2 font-mono text-xs max-w-xs break-words z-10">
                    Error: {weatherError}
                </div>
            )}
        </div>

        {/* Right: Calendar */}
        <div className="w-[55%] h-full relative">
            <CalendarWidget 
                events={events}
                nextEvent={nextEvent}
                configEmail={userName}
                locale={locale}
            />
            
            {/* Sign In Overlay if configured but not authenticated */}
            {!isCalendarAuthenticated && (
                <div className="absolute bottom-4 right-4 z-20">
                     <button 
                        onClick={handleGoogleSignIn}
                        className="bg-black text-white px-4 py-2 font-bold uppercase tracking-wider text-sm hover:bg-gray-800"
                     >
                        {getTranslation('sync_button', locale)}
                     </button>
                </div>
            )}
        </div>
      </div>

      {/* Config Modal */}
      {showConfig && (
        <div className="absolute inset-0 bg-white/90 backdrop-blur-sm z-50 flex items-center justify-center p-10">
            <div className="bg-white border-4 border-black p-8 w-full max-w-2xl shadow-2xl">
                <h2 className="text-4xl font-black mb-6">{getTranslation('configuration', locale)}</h2>
                <div className="mb-4">
                    <label className="block font-bold mb-2">{getTranslation('config_yaml', locale)}</label>
                    <textarea 
                        className="w-full h-64 border-2 border-black p-4 font-mono text-sm resize-none focus:outline-none focus:ring-4 ring-gray-300"
                        value={configStr}
                        onChange={(e) => setConfigStr(e.target.value)}
                    />
                    <p className="text-xs text-gray-500 mt-2">
                        {getTranslation('config_help', locale)}
                    </p>
                </div>
                <div className="flex justify-end gap-4">
                    <button 
                        onClick={() => setShowConfig(false)}
                        className="px-6 py-3 font-bold border-2 border-black hover:bg-gray-100"
                    >
                        {getTranslation('cancel', locale)}
                    </button>
                    <button 
                        onClick={handleConfigSave}
                        className="px-6 py-3 font-bold bg-black text-white border-2 border-black hover:bg-gray-800"
                    >
                        {getTranslation('save_reload', locale)}
                    </button>
                </div>
            </div>
        </div>
      )}
    </div>
  );
};

export default App;