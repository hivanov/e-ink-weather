
export const translations: Record<string, Record<string, string>> = {
  'en-US': {
    humidity: 'Humidity',
    uv_index: 'UV Index',
    wind: 'Wind',
    dir: 'Dir',
    todays_trend: "Today's Trend",
    today: 'Today',
    calendar: 'Calendar',
    schedule: 'Schedule',
    up_next: 'Up Next',
    no_events: 'No pending events for today.',
    loading: 'Loading...',
    weather_unavailable: 'Weather data unavailable',
    sync_button: 'Sync Google Calendar'
  },
  'bg-BG': {
    humidity: 'Влажност',
    uv_index: 'UV Индекс',
    wind: 'Вятър',
    dir: 'Посока',
    todays_trend: 'Тенденция днес',
    today: 'Днес',
    calendar: 'Календар',
    schedule: 'График',
    up_next: 'Следващо',
    no_events: 'Няма предстоящи събития за днес.',
    loading: 'Зареждане...',
    weather_unavailable: 'Няма данни за времето',
    sync_button: 'Синхронизиране'
  },
  // Add more languages as needed, fallback to English
};

export const getTranslation = (key: string, locale: string = 'en-US'): string => {
  // Simple fallback logic
  const lang = translations[locale] ? locale : 'en-US';
  return translations[lang][key] || translations['en-US'][key] || key;
};
