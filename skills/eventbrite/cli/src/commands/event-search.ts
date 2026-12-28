import { z } from "zod";
import { defineCommand, inputFailure } from "../runtime/command";
import { Failure } from "../runtime/envelope";
import searchEvents from "../operations/searchEvents";
import { at, num } from "../lib/text";

const date = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "a date as YYYY-MM-DD");

export default defineCommand({
  name: "event search",
  summary: "Upcoming events in a place, 20 a page, optionally by keyword, free or paid only, or between dates",
  args: z.object({
    place: z
      .string()
      .regex(/^[a-z0-9-]+$/, "the place as Eventbrite writes it in its addresses, e.g. denmark--copenhagen")
      .describe("the place as in Eventbrite's search addresses: denmark--copenhagen, germany--berlin, united-kingdom--london, online"),
    keyword: z.string().min(1).optional().describe("search words, e.g. jazz or stand up comedy"),
    free: z.boolean().default(false).describe("only free events"),
    paid: z.boolean().default(false).describe("only events with paid tickets"),
    from: date.optional().describe("first day, YYYY-MM-DD"),
    to: date.optional().describe("last day, YYYY-MM-DD"),
    page: z.coerce.number().int().min(1).default(1).describe("the page of 20 results, from 1"),
  }),
  uses: [searchEvents],
  output: z.object({
    place: z.string().min(1),
    page: z.number(),
    pageCount: z.number(),
    total: z.number(),
    events: z.array(
      z.object({
        id: z.string().min(1),
        name: z.string().min(1),
        summary: z.string().nullable(),
        start: z.string().min(1),
        end: z.string().nullable(),
        timezone: z.string().min(1),
        online: z.boolean(),
        cancelled: z.boolean().nullable(),
        url: z.string().min(1),
        venue: z
          .object({
            name: z.string().nullable(),
            address: z.string().nullable(),
            city: z.string().nullable(),
            country: z.string().nullable(),
            lat: z.number().nullable(),
            lng: z.number().nullable(),
          })
          .nullable(),
        organizerId: z.string().nullable(),
        tags: z.array(z.string()),
        image: z.string().nullable(),
      }),
    ),
  }),
  run: async ({ place, keyword, free, paid, from, to, page }, { call }) => {
    if (free && paid) inputFailure("Give --free or --paid, not both.");
    // Eventbrite answers a place it does not know with 404: the user's input (exit 2), as for event show. The daily
    // check searches a fixed place, so a moved search page stays Drift.
    const { events } = (
      await call(searchEvents, {
        place,
        filter: free ? "free--events" : paid ? "paid--events" : "all-events",
        q: keyword,
        page: page > 1 ? String(page) : undefined,
        // Eventbrite reads a date range only with both ends.
        start_date: from ?? (to ? new Date().toISOString().slice(0, 10) : undefined),
        end_date: to ?? (from ? from.slice(0, 4) + "-12-31" : undefined),
      }).catch((e) => {
        if (e instanceof Failure && e.kind === "drift" && e.fingerprint?.endsWith(":http::404")) inputFailure(`Eventbrite knows no place "${place}": copy it from an Eventbrite search address, e.g. denmark--copenhagen.`);
        throw e;
      })
    ).server.search_data;
    return {
      place,
      page: events.pagination.page_number,
      pageCount: events.pagination.page_count,
      total: events.pagination.object_count,
      events: events.results.map((e) => {
        const v = e.primary_venue;
        const a = v?.address;
        return {
          id: e.id,
          name: e.name,
          summary: e.summary ?? null,
          start: at(e.start_date, e.start_time)!,
          end: at(e.end_date, e.end_time),
          timezone: e.timezone,
          online: e.is_online_event,
          cancelled: e.is_cancelled ?? null,
          url: e.url,
          venue: v
            ? { name: v.name ?? null, address: a?.localized_address_display ?? null, city: a?.city ?? null, country: a?.country ?? null, lat: num(a?.latitude), lng: num(a?.longitude) }
            : null,
          organizerId: e.primary_organizer_id ?? null,
          tags: (e.tags ?? []).map((t) => t.display_name).filter((t) => t !== ""),
          image: e.image?.url ?? null,
        };
      }),
    };
  },
});
