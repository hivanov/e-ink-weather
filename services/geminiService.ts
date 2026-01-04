import { GoogleGenAI, Type } from "@google/genai";
import { WeatherData } from "../types";

export class GeminiService {
  private client: GoogleGenAI;

  constructor(apiKey: string) {
    this.client = new GoogleGenAI({ apiKey });
  }

  async getWeather(location: string, locale: string = "en-US"): Promise<WeatherData> {
    try {
      const response = await this.client.models.generateContent({
        model: 'gemini-3-flash-preview',
        contents: `What is the detailed current weather and forecast for ${location}? 
        Respond in ${locale} language.
        Include:
        - location_name: The name of the location (city, country) localized in ${locale}.
        - Current: Temp (C), Condition, Humidity (%), Wind Speed (kph), Wind Degree (0-360), Wind Direction (e.g. NW), UV Index, Moon Phase.
        - Astronomy: Sunrise, Sunset, Moonrise, Moonset (all in 24h HH:MM format).
        - Hourly Forecast for Today: Next 6-8 data points (time HH:MM and temp C).
        - Daily Forecast: Next 5 days. For the 'day' field, provide the full name of the weekday (e.g., Monday, Tuesday) in ${locale}.
        - Alerts: Any weather alerts like 'High Wind', 'High UV', 'Magnetic Storm', etc.
        `,
        config: {
          tools: [{ googleSearch: {} }],
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              location_name: { type: Type.STRING },
              units: {
                type: Type.OBJECT,
                properties: {
                  temp: { type: Type.STRING },
                  speed: { type: Type.STRING }
                }
              },
              current: {
                type: Type.OBJECT,
                properties: {
                  temp: { type: Type.NUMBER },
                  condition: { type: Type.STRING },
                  humidity: { type: Type.NUMBER },
                  wind_speed: { type: Type.NUMBER },
                  wind_degree: { type: Type.NUMBER },
                  wind_dir: { type: Type.STRING },
                  uv_index: { type: Type.NUMBER },
                  moon_phase: { type: Type.STRING },
                  alerts: { 
                    type: Type.ARRAY, 
                    items: { type: Type.STRING } 
                  },
                  astronomy: {
                    type: Type.OBJECT,
                    properties: {
                      sunrise: { type: Type.STRING },
                      sunset: { type: Type.STRING },
                      moonrise: { type: Type.STRING },
                      moonset: { type: Type.STRING }
                    },
                    required: ["sunrise", "sunset"]
                  }
                },
                required: ["temp", "condition", "humidity", "wind_speed", "wind_degree", "wind_dir", "uv_index", "moon_phase", "astronomy"]
              },
              hourly: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    time: { type: Type.STRING },
                    temp: { type: Type.NUMBER }
                  },
                  required: ["time", "temp"]
                }
              },
              forecast: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    day: { type: Type.STRING, description: "Full name of the day, e.g. Monday" },
                    temp_max: { type: Type.NUMBER },
                    temp_min: { type: Type.NUMBER },
                    condition: { type: Type.STRING }
                  },
                  required: ["day", "temp_max", "temp_min", "condition"]
                }
              }
            },
            required: ["current", "hourly", "forecast"]
          }
        }
      });

      if (response.text) {
        const data = JSON.parse(response.text) as WeatherData;
        // Ensure units are set if AI forgets, default to Metric as per prompt
        if (!data.units) {
            data.units = { temp: '°C', speed: 'km/h' };
        }
        return data;
      }
      throw new Error("No response text from Gemini");
    } catch (error) {
      console.error("Failed to fetch weather:", error);
      throw error;
    }
  }
}