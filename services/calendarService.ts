import { CalendarEvent } from "../types";

declare var gapi: any;
declare var google: any;

export class CalendarService {
  private clientId: string;
  private tokenClient: any;
  private isAuthenticated: boolean = false;
  private userEmail: string = "";
  private userName: string = "";

  constructor(clientId: string, clientSecret?: string) {
    this.clientId = clientId;
    // clientSecret is purposely ignored to force Implicit Flow (Token Flow)
    // This avoids the 'redirect_uri=storagerelay' 400 error common in client-side apps
    // without a strictly configured backend origin.
  }

  async init(): Promise<void> {
    console.log("[CalendarService] Initializing...");
    console.log(`[CalendarService] Current Origin: ${window.location.origin}`);
    console.log(`[CalendarService] Client ID Configured: ${this.clientId ? 'Yes' : 'No'}`);

    if (typeof gapi === 'undefined' || typeof google === 'undefined') {
        console.warn("[CalendarService] Google Scripts not loaded yet. Waiting...");
        return;
    }

    try {
        await new Promise((resolve) => gapi.load('client', resolve));
        await gapi.client.init({
            discoveryDocs: ['https://www.googleapis.com/discovery/v1/apis/calendar/v3/rest'],
        });
        console.log("[CalendarService] GAPI Client Initialized.");

        // We use initTokenClient (Implicit Flow) exclusively now.
        // It returns an access token directly without the Code Exchange step that causes CORS/Relay issues.
        console.log("[CalendarService] Initializing Token Client (Implicit Flow)...");
        this.tokenClient = google.accounts.oauth2.initTokenClient({
            client_id: this.clientId,
            scope: 'https://www.googleapis.com/auth/calendar.events.readonly https://www.googleapis.com/auth/userinfo.profile https://www.googleapis.com/auth/userinfo.email',
            callback: '', // defined at request time
            error_callback: (err: any) => {
                console.error("[CalendarService] Auth Error Callback:", err);
            }
        });

    } catch (e) {
        console.error("[CalendarService] Initialization Failed:", e);
    }
  }

  async signIn(): Promise<{ name: string; email: string }> {
    console.log("[CalendarService] Sign In requested via Implicit Flow.");
    return new Promise((resolve, reject) => {
        this.tokenClient.callback = async (resp: any) => {
            console.log("[CalendarService] Token Response Received");
            if (resp.error) {
                console.error("[CalendarService] Auth Error:", resp);
                reject(resp);
                return;
            }
            
            if (resp.access_token) {
                console.log("[CalendarService] Access Token obtained.");
                this.isAuthenticated = true;
                
                // Manually set token for gapi client to use in subsequent requests
                gapi.client.setToken({
                    access_token: resp.access_token,
                });

                try {
                    const userInfo = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
                        headers: { Authorization: `Bearer ${resp.access_token}` }
                    }).then(r => r.json());
                    
                    this.userEmail = userInfo.email;
                    this.userName = userInfo.name || userInfo.email;
                    console.log(`[CalendarService] Authenticated as ${this.userEmail}`);
                    resolve({ name: this.userName, email: this.userEmail });
                } catch (e) {
                    console.warn("[CalendarService] User Info fetch failed, falling back.");
                    resolve({ name: "Authenticated User", email: "User" });
                }
            } else {
                reject(new Error("No access token received"));
            }
        };
        
        // Trigger the popup
        this.tokenClient.requestAccessToken({ prompt: 'consent' });
    });
  }

  async getEvents(): Promise<{ events: CalendarEvent[], nextEvent: CalendarEvent | null }> {
    if (!this.isAuthenticated) throw new Error("Not authenticated");

    const now = new Date();
    const endOfDay = new Date(now);
    endOfDay.setHours(23, 59, 59, 999);

    const todayResp = await gapi.client.calendar.events.list({
      'calendarId': 'primary',
      'timeMin': now.toISOString(),
      'timeMax': endOfDay.toISOString(),
      'showDeleted': false,
      'singleEvents': true,
      'orderBy': 'startTime',
    });

    const events: CalendarEvent[] = (todayResp.result.items || []).map((item: any) => ({
      id: item.id,
      title: item.summary || 'No Title',
      startTime: item.start.dateTime || item.start.date,
      endTime: item.end.dateTime || item.end.date,
      isAllDay: !item.start.dateTime
    }));

    const nextResp = await gapi.client.calendar.events.list({
      'calendarId': 'primary',
      'timeMin': endOfDay.toISOString(),
      'maxResults': 1,
      'showDeleted': false,
      'singleEvents': true,
      'orderBy': 'startTime',
    });

    let nextEvent: CalendarEvent | null = null;
    if (nextResp.result.items && nextResp.result.items.length > 0) {
        const item = nextResp.result.items[0];
        nextEvent = {
            id: item.id,
            title: item.summary || 'No Title',
            startTime: item.start.dateTime || item.start.date,
            endTime: item.end.dateTime || item.end.date,
            isAllDay: !item.start.dateTime
        };
    }

    return { events, nextEvent };
  }
}