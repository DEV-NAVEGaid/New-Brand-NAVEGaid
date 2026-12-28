import { OAuth2Client } from "google-auth-library";
import { z } from "zod";
import { config } from "./config";
import { storeDomain } from "./doNotContact";

/**
 * Came back without anyone entering it (OTH-237), read-only from one Google account: the calls booked on its
 * calendar (the booking page is a Google Calendar appointment schedule, which has no webhooks) and the Search Console
 * properties stores have added it to. Off until AI_GOOGLE_CLIENT_ID, AI_GOOGLE_CLIENT_SECRET and
 * AI_GOOGLE_REFRESH_TOKEN are set (docs/outreach.md says how to get them).
 */
export const googleReady = () => {
  const { clientId, clientSecret, refreshToken } = config.aiReadiness.google;
  return Boolean(clientId && clientSecret && refreshToken);
};

function client() {
  const { clientId, clientSecret, refreshToken } = config.aiReadiness.google;
  const auth = new OAuth2Client({ clientId, clientSecret });
  auth.setCredentials({ refresh_token: refreshToken });
  return auth;
}

/** Someone other than the calendar's owner on an event: who booked, and when the event was made. */
export interface Booking {
  email: string;
  created: string;
}

const eventsSchema = z.object({
  items: z
    .array(
      z.object({
        status: z.string().optional(),
        created: z.string().optional(),
        attendees: z
          .array(z.object({ email: z.string().optional(), self: z.boolean().optional(), responseStatus: z.string().optional() }))
          .optional(),
      }),
    )
    .default([]),
});

/** The guests of every event on the booking calendar that starts after `since`. Declined guests and cancelled events aren't bookings. */
export async function bookings(since: string): Promise<Booking[]> {
  const calendar = encodeURIComponent(config.aiReadiness.google.calendarId);
  // ponytail: one page of 2,500 events (about 30 days of a busy calendar); page with nextPageToken if that ever fills.
  const res = await client().request({
    url: `https://www.googleapis.com/calendar/v3/calendars/${calendar}/events`,
    params: { timeMin: since, singleEvents: true, maxResults: 2500 },
    timeout: 20_000,
  });
  const events = eventsSchema.parse(res.data).items;
  return events.flatMap((event) =>
    event.status === "cancelled" || !event.created
      ? []
      : (event.attendees ?? [])
          .filter((guest) => guest.email && !guest.self && guest.responseStatus !== "declined")
          .map((guest) => ({ email: guest.email!.trim().toLowerCase(), created: new Date(event.created!).toISOString() })),
  );
}

const sitesSchema = z.object({
  siteEntry: z.array(z.object({ siteUrl: z.string(), permissionLevel: z.string() })).default([]),
});

/**
 * The stores' own domains of the Search Console properties the account can read: "sc-domain:shop.example" and
 * "https://www.shop.example/" are both "shop.example". A property it was added to unverified gives no access.
 */
export async function searchConsoleSites(): Promise<string[]> {
  const res = await client().request({ url: "https://www.googleapis.com/webmasters/v3/sites", timeout: 20_000 });
  return sitesSchema
    .parse(res.data)
    .siteEntry.filter((site) => site.permissionLevel !== "siteUnverifiedUser")
    .map((site) => storeDomain(site.siteUrl.replace(/^sc-domain:/i, "")))
    .filter((domain): domain is string => domain !== null);
}
