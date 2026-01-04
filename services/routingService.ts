import { TravelInfo, TravelMode } from "../types";

export class RoutingService {
  private apiKey: string;

  constructor(apiKey: string) {
    this.apiKey = apiKey;
  }

  // Calculate distance between two lat/lng points in meters (Haversine formula)
  private getDistanceFromLatLonInM(lat1: number, lon1: number, lat2: number, lon2: number) {
    var R = 6371; // Radius of the earth in km
    var dLat = this.deg2rad(lat2 - lat1);
    var dLon = this.deg2rad(lon2 - lon1);
    var a =
      Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos(this.deg2rad(lat1)) * Math.cos(this.deg2rad(lat2)) *
      Math.sin(dLon / 2) * Math.sin(dLon / 2);
    var c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    var d = R * c; // Distance in km
    return d * 1000;
  }

  private deg2rad(deg: number) {
    return deg * (Math.PI / 180);
  }

  // Geocode an address string to Lat/Lng
  private async geocode(address: string): Promise<{ lat: number, lng: number } | null> {
    if (!this.apiKey) return null;
    try {
        const res = await fetch(`https://maps.googleapis.com/maps/api/geocode/json?address=${encodeURIComponent(address)}&key=${this.apiKey}`);
        const data = await res.json();
        if (data.status === 'OK' && data.results && data.results.length > 0) {
            return data.results[0].geometry.location;
        } else {
            console.warn(`[RoutingService] Geocoding failed for '${address}':`, data.status, data.error_message);
        }
    } catch (e) {
        console.error("[RoutingService] Geocoding network error", e);
    }
    return null;
  }

  // Calculate Buffer Time based on distance (logarithmic)
  private calculateBufferMinutes(distanceMeters: number): number {
    const distanceKm = distanceMeters / 1000;
    
    // Base buffer: 10 mins
    let buffer = 10;

    // For local (< 10km), keep 10 mins.
    // For longer distances, grow logarithmically.
    // Heuristic: Add 20 minutes for every order of magnitude increase after 10km?
    // Let's use: 10 + 20 * log10(distance/10) if dist > 10.
    if (distanceKm > 10) {
        buffer += 20 * Math.log10(distanceKm / 10);
    }

    return Math.round(buffer);
  }

  async getTravelInfo(origin: { lat: number; lng: number }, destination: string, arrivalTime: Date): Promise<TravelInfo | null> {
    if (!this.apiKey) {
        console.warn("[RoutingService] No API Key provided.");
        return null;
    }
    if (!destination) {
        console.warn("[RoutingService] No destination provided.");
        return null;
    }

    console.log(`[RoutingService] Calculating route from (${origin.lat}, ${origin.lng}) to '${destination}' for arrival at ${arrivalTime.toISOString()}`);

    try {
        // 1. Geocode Destination to get straight-line distance for Mode Selection
        const destCoords = await this.geocode(destination);
        if (!destCoords) {
            console.warn(`[RoutingService] Could not resolve coordinates for destination: ${destination}`);
            return null;
        }

        const distanceMeters = this.getDistanceFromLatLonInM(origin.lat, origin.lng, destCoords.lat, destCoords.lng);
        console.log(`[RoutingService] Straight-line distance: ${Math.round(distanceMeters)}m`);
        
        // 2. Select Mode
        let mode = TravelMode.DRIVE; // Default
        if (distanceMeters < 1000) {
            mode = TravelMode.WALK;
        } else if (distanceMeters > 600000) { // 600km
            mode = TravelMode.TRANSIT;
        } else {
            mode = TravelMode.DRIVE; 
        }
        console.log(`[RoutingService] Selected Travel Mode: ${mode}`);

        // 3. Call Google Routes API
        // https://routes.googleapis.com/directions/v2:computeRoutes
        
        const requestBody = {
            origin: { location: { latLng: { latitude: origin.lat, longitude: origin.lng } } },
            destination: { location: { latLng: { latitude: destCoords.lat, longitude: destCoords.lng } } }, // Use coords for precision
            travelMode: mode,
            arrivalTime: arrivalTime.toISOString(), // For Transit, this helps find the right schedule. For Drive, it's mostly traffic estimation.
            routingPreference: mode === TravelMode.DRIVE ? 'TRAFFIC_AWARE' : undefined,
            computeAlternativeRoutes: false
        };

        const routesRes = await fetch('https://routes.googleapis.com/directions/v2:computeRoutes', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'X-Goog-Api-Key': this.apiKey,
                'X-Goog-FieldMask': 'routes.duration,routes.distanceMeters,routes.legs' // Ask for duration and distance
            },
            body: JSON.stringify(requestBody)
        });

        const routesData = await routesRes.json();

        if (routesData.error) {
             console.error("[RoutingService] API Error:", routesData.error);
             return null;
        }

        if (routesData.routes && routesData.routes.length > 0) {
            const route = routesData.routes[0];
            // Duration string format "123s"
            const durationSeconds = parseInt(route.duration.replace('s', ''));
            const actualDistance = route.distanceMeters;

            console.log(`[RoutingService] Route Found. Distance: ${actualDistance}m, Duration: ${durationSeconds}s`);

            // 4. Calculate Buffer
            const bufferMinutes = this.calculateBufferMinutes(actualDistance);
            console.log(`[RoutingService] Calculated Buffer: ${bufferMinutes}m`);
            
            // 5. Calculate Leave Time
            // leaveTime = arrivalTime - duration - buffer
            const leaveTime = new Date(arrivalTime.getTime() - (durationSeconds * 1000) - (bufferMinutes * 60 * 1000));
            
            // Relative arrival time is just the buffer used for accommodation
            const calculatedArrivalTime = new Date(arrivalTime.getTime() - (bufferMinutes * 60 * 1000));

            const result: TravelInfo = {
                mode,
                durationSeconds,
                distanceMeters: actualDistance,
                bufferMinutes,
                leaveTime,
                arrivalTime: calculatedArrivalTime
            };

            console.log("[RoutingService] Result:", result);
            return result;
        } else {
            console.warn("[RoutingService] No routes found.");
        }

    } catch (e) {
        console.error("[RoutingService] Routing Exception:", e);
    }

    return null;
  }
}