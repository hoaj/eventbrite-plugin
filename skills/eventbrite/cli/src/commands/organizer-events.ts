import { z } from "zod";
import { defineCommand, inputFailure } from "../runtime/command";
import { Failure } from "../runtime/envelope";
import listOrganizerEvents from "../operations/listOrganizerEvents";
import { at, num } from "../lib/text";

const PAGE_SIZE = 50;

export default defineCommand({
  name: "organizer events",
  summary: "An organiser's upcoming events with price and sold-out status, 50 a page",
  args: z.object({
    id: z.string().regex(/^\d+$/, "the organiser's number").describe("the organiser's id, as `event show` gives it (organizer.id)"),
    page: z.coerce.number().int().min(1).default(1).describe("the page of 50 events, from 1"),
  }),
  uses: [listOrganizerEvents],
  output: z.object({
    page: z.number(),
    total: z.number(),
    hasMore: z.boolean(),
    events: z.array(
      z.object({
        id: z.string().min(1),
        name: z.string().min(1),
        summary: z.string().nullable(),
        start: z.string().min(1),
        end: z.string().nullable(),
        timezone: z.string(),
        online: z.boolean(),
        cancelled: z.boolean().nullable(),
        url: z.string().min(1),
        free: z.boolean().nullable(),
        soldOut: z.boolean().nullable(),
        price: z.object({ low: z.number().nullable(), high: z.number().nullable(), currency: z.string() }).nullable(),
        salesStatus: z.string().nullable(),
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
        image: z.string().nullable(),
      }),
    ),
  }),
  run: async ({ id, page }, { call }) => {
    const r = await call(listOrganizerEvents, { id, page: String(page), pageSize: String(PAGE_SIZE) }).catch((e) => {
      if (e instanceof Failure && e.kind === "drift" && e.fingerprint?.endsWith(":http::404")) inputFailure("No organiser with that --id: take one from `event show`.");
      throw e;
    });
    return {
      page,
      total: r.total,
      hasMore: r.hasMore,
      events: r.events.map((e) => {
        const t = e.ticket_availability;
        // The "available" prices are the ones the event page shows (its offers); maximum_ticket_price can repeat the minimum.
        const low = t?.available_minimum_ticket_price ?? t?.minimum_ticket_price;
        const high = t?.available_maximum_ticket_price ?? t?.maximum_ticket_price;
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
          free: t?.is_free ?? null,
          soldOut: t?.is_sold_out ?? null,
          price: low || high ? { low: num(low?.major_value), high: num(high?.major_value), currency: (low ?? high)!.currency } : null,
          salesStatus: e.event_sales_status?.sales_status ?? null,
          venue: v
            ? { name: v.name ?? null, address: a?.localized_address_display ?? null, city: a?.city ?? null, country: a?.country ?? null, lat: num(a?.latitude), lng: num(a?.longitude) }
            : null,
          image: e.image?.url ?? null,
        };
      }),
    };
  },
});
