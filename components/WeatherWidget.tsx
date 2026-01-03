import React, { useEffect, useState } from 'react';
import { WeatherData } from '../types';
import { Icons } from '../constants';
import { getTranslation } from '../utils/i18n';

interface Props {
  data: WeatherData | null;
  location: string;
  loading: boolean;
  locale: string;
}

const getWeatherIcon = (condition: string) => {
  const c = condition.toLowerCase();
  if (c.includes('rain') || c.includes('drizzle')) return <Icons.Rain className="w-full h-full" />;
  if (c.includes('snow') || c.includes('ice')) return <Icons.Snow className="w-full h-full" />;
  if (c.includes('cloud') || c.includes('overcast')) return <Icons.Cloud className="w-full h-full" />;
  return <Icons.Sun className="w-full h-full" />;
};

const WindBars: React.FC<{ kph: number }> = ({ kph }) => {
  const level = kph < 5 ? 1 : kph < 20 ? 2 : kph < 40 ? 3 : kph < 60 ? 4 : 5;
  return (
    <div className="flex items-end gap-[2px] h-6">
      {[1, 2, 3, 4, 5].map((i) => (
        <div
          key={i}
          className={`w-2 rounded-sm border-2 border-black ${i <= level ? 'bg-black' : 'bg-transparent'}`}
          style={{ height: `${20 + i * 16}%` }}
        />
      ))}
    </div>
  );
};

const Clock: React.FC<{ locale: string }> = ({ locale }) => {
  const [time, setTime] = useState(new Date());

  useEffect(() => {
    const timer = setInterval(() => setTime(new Date()), 1000 * 60);
    return () => clearInterval(timer);
  }, []);

  return (
    <div className="text-8xl font-black font-mono leading-none tracking-tighter">
      {time.toLocaleTimeString(locale, { hour: '2-digit', minute: '2-digit', hour12: false })}
    </div>
  );
};

const timeToMinutes = (timeStr: string) => {
  if (!timeStr) return -1;
  const [h, m] = timeStr.split(':').map(Number);
  return h * 60 + m;
};

const isDaytime = (minutes: number, sunriseM: number, sunsetM: number) => {
  if (sunriseM === -1 || sunsetM === -1) return true;
  if (sunsetM > sunriseM) {
    return minutes >= sunriseM && minutes < sunsetM;
  }
  return minutes >= sunriseM || minutes < sunsetM;
};

// Advanced SVG Line Graph
const TempGraph: React.FC<{ 
  hourly: { time: string; temp_c: number }[],
  astronomy: { sunrise: string; sunset: string; moonrise: string; moonset: string }
}> = ({ hourly, astronomy }) => {
  if (!hourly || hourly.length === 0) return null;

  const width = 800;
  const height = 180;
  
  const marginTop = 30;
  const marginBottom = 50;
  const graphHeight = height - marginTop - marginBottom;

  const temps = hourly.map(h => h.temp_c);
  const minTemp = Math.floor(Math.min(...temps) - 1);
  const maxTemp = Math.ceil(Math.max(...temps) + 1);
  const range = maxTemp - minTemp || 1;

  const sunriseM = timeToMinutes(astronomy.sunrise);
  const sunsetM = timeToMinutes(astronomy.sunset);
  const moonriseM = timeToMinutes(astronomy.moonrise);
  const moonsetM = timeToMinutes(astronomy.moonset);

  const startM = timeToMinutes(hourly[0].time);
  const endM = timeToMinutes(hourly[hourly.length - 1].time);
  const chartDuration = (endM < startM ? endM + 1440 : endM) - startM;

  const getX = (timeStr: string) => {
    let m = timeToMinutes(timeStr);
    if (m < startM) m += 1440;
    return ((m - startM) / chartDuration) * width;
  };
  
  const getY = (temp: number) => {
    return marginTop + graphHeight - ((temp - minTemp) / range) * graphHeight;
  };

  const points = hourly.map((h) => `${getX(h.time)},${getY(h.temp_c)}`).join(' ');

  const gridLines = [];
  for (let t = minTemp; t <= maxTemp; t += 2) { 
      gridLines.push(t);
  }

  // Use explicit Material icons from constants, ensure visibility
  const astroEvents = [
    { label: 'Sunrise', type: 'rise', icon: <Icons.Sun width="20" height="20" />, time: astronomy.sunrise, min: sunriseM },
    { label: 'Sunset', type: 'set', icon: <Icons.Sun width="20" height="20" />, time: astronomy.sunset, min: sunsetM },
    { label: 'Moonrise', type: 'rise', icon: <Icons.Moon width="20" height="20" />, time: astronomy.moonrise, min: moonriseM },
    { label: 'Moonset', type: 'set', icon: <Icons.Moon width="20" height="20" />, time: astronomy.moonset, min: moonsetM },
  ].filter(e => {
    if (e.min === -1) return false;
    let m = e.min;
    if (m < startM) m += 1440;
    const pos = (m - startM) / chartDuration;
    return pos >= 0.02 && pos <= 0.98;
  });

  return (
    <div className="w-full h-full relative">
       <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-full">
          {gridLines.map(t => (
             <g key={t}>
                <line 
                    x1="0" y1={getY(t)} x2={width} y2={getY(t)} 
                    stroke="#CCCCCC" 
                    strokeWidth="1" 
                    strokeDasharray="4 4"
                />
             </g>
          ))}
          <polyline
             points={points}
             fill="none"
             stroke="black"
             strokeWidth="4"
             strokeLinecap="round"
             strokeLinejoin="round"
          />
          {hourly.map((h, i) => {
             const cx = getX(h.time);
             const cy = getY(h.temp_c);
             const m = timeToMinutes(h.time);
             const isDay = isDaytime(m, sunriseM, sunsetM);
             return (
               <g key={i}>
                 <circle cx={cx} cy={cy} r="4" fill="black" stroke="white" strokeWidth="2" />
                 <text x={cx} y={cy - 12} textAnchor="middle" fontSize="16" fontWeight="bold" fill="black">{Math.round(h.temp_c)}°</text>
                 <g>
                    {isDay 
                      ? <Icons.Sun x={cx - 10} y={height - 40} width="20" height="20" />
                      : <Icons.Moon x={cx - 10} y={height - 40} width="20" height="20" />
                    }
                    <text x={cx} y={height - 5} textAnchor="middle" fontSize="12" className="font-mono fill-gray-600">{h.time}</text>
                 </g>
               </g>
             );
          })}
          {astroEvents.map((evt, i) => {
             const x = getX(evt.time);
             const isRise = evt.type === 'rise';
             return (
                 <g key={`astro-${i}`}>
                    <line x1={x} y1={marginTop} x2={x} y2={height - 25} stroke="black" strokeWidth="1" strokeDasharray="2 2" />
                    <g transform={`translate(${x - 10}, ${marginTop - 25})`}>
                        {isRise ? <Icons.AstroRise width="20" height="20" /> : <Icons.AstroSet width="20" height="20" />}
                    </g>
                    <g transform={`translate(${x + 10}, ${marginTop - 25})`}>
                       {evt.icon}
                    </g>
                 </g>
             );
          })}
       </svg>
    </div>
  );
};

export const WeatherWidget: React.FC<Props> = ({ data, location, loading, locale }) => {
  if (loading) {
    return (
      <div className="flex-1 border-r-4 border-black p-6 flex items-center justify-center bg-white">
        <div className="text-2xl font-bold animate-pulse">{getTranslation('loading', locale)}</div>
      </div>
    );
  }

  if (!data) {
    return (
      <div className="flex-1 border-r-4 border-black p-6 flex items-center justify-center bg-white">
        <div className="text-xl">{getTranslation('weather_unavailable', locale)}</div>
      </div>
    );
  }

  // Use localized location name if available, else config location
  const displayLocation = data.location_name || location;

  return (
    <div className="flex-1 flex flex-col h-full border-r-4 border-black bg-white text-black overflow-hidden">
      
      <div className="p-6 border-b-4 border-black flex justify-between items-start shrink-0">
        <div>
           <Clock locale={locale} />
           <div className="text-xl font-bold uppercase tracking-widest mt-1">{displayLocation}</div>
        </div>
        <div className="flex flex-col items-end gap-2">
           <div className="flex items-center gap-2">
             <span className="text-sm font-bold uppercase">{data.current.moon_phase}</span>
             <Icons.Moon className="w-6 h-6 shrink-0" />
           </div>
           {data.current.alerts && data.current.alerts.length > 0 && (
             <div className="flex items-center gap-2 text-black">
               <span className="text-xs font-bold uppercase bg-black text-white px-2 py-1">
                 {data.current.alerts[0]}
               </span>
               <Icons.Alert className="w-6 h-6 animate-pulse shrink-0" />
             </div>
           )}
        </div>
      </div>

      <div className="flex-1 p-6 flex flex-col min-h-0">
        
        <div className="flex items-center justify-between mb-4 shrink-0">
           <div className="flex items-center gap-4">
              <div className="w-24 h-24 shrink-0">
                  {getWeatherIcon(data.current.condition)}
              </div>
              <div>
                  <div className="text-7xl font-black">{Math.round(data.current.temp_c)}°</div>
                  <div className="text-xl font-bold">{data.current.condition}</div>
              </div>
           </div>
           
           <div className="grid grid-cols-2 gap-x-8 gap-y-4">
               <div className="flex items-center gap-2">
                  <Icons.Humidity className="w-8 h-8 shrink-0" />
                  <div>
                    <div className="text-xs font-bold uppercase">{getTranslation('humidity', locale)}</div>
                    <div className="text-xl font-mono font-bold">{data.current.humidity}%</div>
                  </div>
               </div>
               
               <div className="flex items-center gap-2">
                  <Icons.UV className="w-8 h-8 shrink-0" />
                  <div>
                    <div className="text-xs font-bold uppercase">{getTranslation('uv_index', locale)}</div>
                    <div className="text-xl font-mono font-bold">{data.current.uv_index}</div>
                  </div>
               </div>

               <div className="flex items-center gap-2">
                  <div className="relative w-8 h-8 border-2 border-black rounded-full flex items-center justify-center shrink-0">
                      <Icons.Compass 
                        className="w-8 h-8 absolute" 
                        style={{ transform: `rotate(${data.current.wind_degree}deg)` }} 
                      />
                  </div>
                  <div>
                     <div className="text-xs font-bold uppercase">{getTranslation('dir', locale)}</div>
                     <div className="text-xl font-mono font-bold">{data.current.wind_dir}</div>
                  </div>
               </div>

               <div className="flex items-center gap-2">
                  <Icons.Wind className="w-8 h-8 shrink-0" />
                  <div>
                    <div className="text-xs font-bold uppercase">{getTranslation('wind', locale)}</div>
                    <div className="flex items-center gap-2">
                         <span className="text-xl font-mono font-bold">{Math.round(data.current.wind_kph)}</span>
                         <WindBars kph={data.current.wind_kph} />
                    </div>
                  </div>
               </div>
           </div>
        </div>

        <div className="w-full mt-auto relative" style={{ height: '20%' }}>
           <div className="absolute top-0 left-0 text-xs font-bold uppercase tracking-widest bg-white pr-2 z-10">{getTranslation('todays_trend', locale)}</div>
           <TempGraph hourly={data.hourly} astronomy={data.current.astronomy} />
        </div>

      </div>

      <div className="h-40 flex border-t-4 border-black shrink-0">
        {data.forecast.slice(0, 5).map((day, idx) => (
          <div key={idx} className={`flex-1 flex flex-col items-center justify-center p-2 ${idx < 4 ? 'border-r-2 border-black' : ''}`}>
            <span className="text-lg font-bold mb-1">{day.day}</span>
            <div className="w-10 h-10 mb-1 shrink-0">
                {getWeatherIcon(day.condition)}
            </div>
            <div className="text-md font-mono font-bold">
              {Math.round(day.temp_max_c)}° <span className="text-gray-500 font-normal">/ {Math.round(day.temp_min_c)}°</span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};