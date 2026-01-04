import React, { useEffect, useState } from 'react';
import { CalendarEvent } from '../types';
import { Icons } from '../constants';
import { getTranslation } from '../utils/i18n';

interface Props {
  events: CalendarEvent[];
  nextEvent: CalendarEvent | null;
  configEmail: string; // This now holds the User Name ideally
  locale: string;
}

const getRelativeTime = (dateStr: string, type: 'appointment' | 'schedule', now: Date, locale: string) => {
    const target = new Date(dateStr);
    const diffMs = target.getTime() - now.getTime();
    if (diffMs < 0) return getTranslation('started', locale); 

    const diffMins = Math.floor(diffMs / 60000);
    const diffHours = Math.floor(diffMins / 60);
    const diffDays = Math.floor(diffHours / 24);

    const format = (key: string, replacements: Record<string, number>) => {
        let text = getTranslation(key, locale);
        for (const [k, v] of Object.entries(replacements)) {
            text = text.replace(`{${k}}`, v.toString());
        }
        return text;
    };

    if (type === 'appointment') {
        if (diffDays > 0) {
            const remHours = diffHours % 24;
            return format('in_d_h', { d: diffDays, h: remHours });
        }
         if (diffHours > 0) {
             const remMins = diffMins % 60;
             return format('in_h_m', { h: diffHours, m: remMins });
         }
         return format('in_m', { m: diffMins });
    } else {
        if (diffDays > 0) return format('in_d', { d: diffDays });
        if (diffHours > 0) {
            const remMins = diffMins % 60;
            return format('in_h_m', { h: diffHours, m: remMins });
        }
        return format('in_m', { m: diffMins });
    }
};

export const CalendarWidget: React.FC<Props> = ({ events, nextEvent, configEmail, locale }) => {
  const [now, setNow] = useState(new Date());

  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 1000 * 60);
    return () => clearInterval(timer);
  }, []);

  // Format Date: Day Name prominent
  const dayName = now.toLocaleDateString(locale, { weekday: 'long' });
  const fullDate = now.toLocaleDateString(locale, { month: 'long', day: 'numeric', year: 'numeric' });
  
  const pendingEvents = events.filter(e => new Date(e.endTime) > now);

  return (
    <div className="flex-1 flex flex-col h-full bg-white text-black">
      <div className="p-8 border-b-4 border-black flex justify-between items-end">
        <div>
            {/* Day Name Prominent */}
            <h1 className="text-6xl font-black mb-2 capitalize">{dayName}</h1>
            {/* Full Date Subtext */}
            <p className="text-2xl font-serif italic">{fullDate}</p>
        </div>
        <div className="text-right">
             <p className="text-sm uppercase tracking-widest text-gray-600 mb-1">{getTranslation('calendar', locale)}</p>
             <p className="text-lg font-bold">{configEmail}</p>
        </div>
      </div>

      <div className="flex-1 p-8 overflow-y-auto">
        
        {pendingEvents.length === 0 ? (
           <p className="text-2xl text-gray-500 italic mt-10">{getTranslation('no_events', locale)}</p>
        ) : (
            <div className="space-y-8">
            {pendingEvents.map((evt) => (
                <div key={evt.id} className="flex items-start gap-6">
                    <div className="w-48 pt-1 text-right">
                        <div className="font-mono font-bold text-xl">
                            {new Date(evt.startTime).toLocaleTimeString(locale, { hour: '2-digit', minute: '2-digit' })}
                        </div>
                        <div className="text-sm font-bold text-gray-500 mt-1">
                            {getRelativeTime(evt.startTime, 'schedule', now, locale)}
                        </div>
                    </div>
                    <div className="flex-1 pt-1 border-l-2 border-gray-300 pl-6 relative">
                        <div className="absolute -left-[9px] top-2 w-4 h-4 rounded-full bg-black border-2 border-white"></div>
                        
                        <div className="text-2xl font-bold leading-none mb-1">{evt.title}</div>
                        <div className="text-lg text-gray-600">
                             {new Date(evt.startTime).toLocaleTimeString(locale, { hour: '2-digit', minute: '2-digit' })} - 
                             {new Date(evt.endTime).toLocaleTimeString(locale, { hour: '2-digit', minute: '2-digit' })}
                        </div>
                    </div>
                </div>
            ))}
            </div>
        )}
      </div>

      {nextEvent && (
        <div className="bg-black text-white p-8">
            <div className="flex items-center gap-4 mb-2 opacity-80">
                 <Icons.Calendar className="w-6 h-6" fill="white" />
                 <span className="uppercase tracking-widest font-bold">{getTranslation('up_next', locale)}</span>
            </div>
            <div className="flex justify-between items-end">
                <div>
                    <div className="text-3xl font-bold mb-1">{nextEvent.title}</div>
                    <div className="text-xl font-mono">
                        {new Date(nextEvent.startTime).toLocaleString(locale, { weekday: 'short', hour: '2-digit', minute: '2-digit' })}
                    </div>
                </div>
                <div className="text-right">
                    <div className="text-2xl font-bold text-gray-300">
                        {getRelativeTime(nextEvent.startTime, 'appointment', now, locale)}
                    </div>
                </div>
            </div>
        </div>
      )}
    </div>
  );
};
