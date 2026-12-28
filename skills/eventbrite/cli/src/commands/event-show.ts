import { z } from "zod";
import { defineCommand, inputFailure } from "../runtime/command";
import { Failure } from "../runtime/envelope";
import getEvent from "../operations/getEvent";
import { num, plain } from "../lib/text";

const when = z.object({ local: z.string(), utc: z.string(), timezone: z.string() });
const tz = (w: { local: string; utc: string; timezone: string }) => ({ local: w.local, utc: w.utc, timezone: w.timezone });

export default defineCommand({
  name: "event show",
  summary: "One event with its price, sales window, organiser, venue, description, lineup, FAQ and agenda",
  args: z.object({ id: z.string().regex(/^\d+$/, "the event's number, as event search lists it").describe("the event's id, as `event search` lists it") }),
  uses: [getEvent],
  output: z.object({
    id: z.string().min(1),
    name: z.string().min(1),
    summary: z.string().nullable(),
    description: z.string().nullable(),
    start: when,
    end: when.nullable(),
    status: z.string(),
    online: z.boolean(),
    free: z.boolean(),
    currency: z.string().nullable(),
    price: z.object({ low: z.number().nullable(), high: z.number().nullable() }).nullable(),
    salesStatus: z.string().nullable(),
    soldOut: z.boolean().nullable(),
    salesStart: when.nullable(),
    salesEnd: z.string().nullable(),
    url: z.string().min(1),
    ticketsUrl: z.string().min(1),
    language: z.string().nullable(),
    created: z.string().nullable(),
    organizer: z
      .object({
        id: z.string(),
        name: z.string().nullable(),
        url: z.string().nullable(),
        verified: z.boolean().nullable(),
        badge: z.string().nullable(),
        numEvents: z.number().nullable(),
        totalAttendees: z.number().nullable(),
        hostingYears: z.number().nullable(),
      })
      .nullable(),
    venue: z
      .object({
        name: z.string().nullable(),
        address: z.array(z.string()),
        city: z.string().nullable(),
        country: z.string().nullable(),
        lat: z.number().nullable(),
        lng: z.number().nullable(),
      })
      .nullable(),
    category: z.string().nullable(),
    subcategory: z.string().nullable(),
    format: z.string().nullable(),
    tags: z.array(z.string()),
    images: z.array(z.string()),
    ageRestriction: z.string().nullable(),
    doorTime: z.string().nullable(),
    durationMinutes: z.number().nullable(),
    refund: z.object({ policy: z.string().nullable(), allowed: z.boolean().nullable(), days: z.number().nullable() }).nullable(),
    performers: z.array(z.string()),
    faqs: z.array(z.object({ question: z.string(), answer: z.string() })),
    agenda: z.array(z.object({ title: z.string(), start: z.string().nullable(), end: z.string().nullable(), description: z.string().nullable() })),
    checkout: z.object({
      ticketsBy: z.string().nullable(),
      externalTickets: z.boolean().nullable(),
      reservedSeating: z.boolean().nullable(),
      timedEntry: z.boolean().nullable(),
      donation: z.boolean().nullable(),
      seriesId: z.string().nullable(),
    }),
  }),
  run: async ({ id }, { call }) => {
    // There is no list of every event to check the id against first: a 404 for an id that names no event is the
    // user's input (exit 2). The daily check calls the Operation with an id from a search, so a moved page stays Drift.
    const page = await call(getEvent, { id }).catch((e) => {
      if (e instanceof Failure && e.kind === "drift" && e.fingerprint?.endsWith(":http::404")) inputFailure("No event with that --id: take one from `event search`.");
      throw e;
    });
    const c = page.next.props.pageProps.context;
    const b = c.basicInfo;
    const o = b.organizer;
    const offer = c.seo?.offersSchema?.[0];
    const a = b.venue?.address;
    const good = c.goodToKnow;
    const widgets = c.structuredContent?.widgets;
    const description = (c.structuredContent?.modules ?? [])
      .filter((m) => m.type === "text" && m.text)
      .map((m) => plain(m.text!))
      .filter((t) => t !== "")
      .join("\n\n");
    const orNull = (s: string | null | undefined) => (s ? s : null);
    return {
      id: b.id,
      name: b.name,
      summary: b.summary ?? null,
      description: description || null,
      start: tz(b.startDate),
      end: b.endDate ? tz(b.endDate) : null,
      status: b.status,
      online: b.isOnline,
      free: b.isFree,
      currency: b.currency ?? offer?.priceCurrency ?? null,
      price: offer ? { low: num(offer.lowPrice), high: num(offer.highPrice) } : null,
      salesStatus: c.salesStatus?.salesStatus ?? null,
      soldOut: c.salesStatus?.salesStatus ? c.salesStatus.salesStatus === "sold_out" : offer?.availability ? offer.availability === "SoldOut" : null,
      // Eventbrite sends 1970-01-01 (the epoch) when the organiser set no sales start.
      salesStart: c.salesStatus?.startSalesDate && Date.parse(c.salesStatus.startSalesDate.utc) > 0 ? tz(c.salesStatus.startSalesDate) : null,
      salesEnd: offer?.availabilityEnds ?? null,
      url: b.url,
      ticketsUrl: b.url,
      language: orNull(b.locale),
      created: orNull(b.created),
      organizer: o
        ? {
            id: o.id,
            name: o.name || null,
            url: o.url ?? null,
            verified: o.verified ?? null,
            badge: orNull(o.verifiedBadgeType),
            numEvents: o.numEvents ?? null,
            totalAttendees: o.totalAttendees ?? null,
            hostingYears: o.hostingSince ?? null,
          }
        : null,
      venue: b.venue
        ? { name: b.venue.name ?? null, address: a?.localizedMultiLineAddressDisplay ?? [], city: orNull(a?.city), country: orNull(a?.country), lat: num(a?.latitude), lng: num(a?.longitude) }
        : null,
      category: c.taxonomies?.category ?? null,
      subcategory: c.taxonomies?.subcategory ?? null,
      format: c.taxonomies?.format ?? null,
      // The page's breadcrumbs (country, region, city, category) are tags too: keep the event's own.
      tags: (c.tags ?? [])
        .filter((t) => !t.trackingAction.startsWith("Breadcrumb"))
        .map((t) => t.text.text.replace(/\{(\w+)\}/g, (_, k: string) => t.text.placeholders?.[k] ?? "").trim())
        .filter((t) => t !== ""),
      images: (c.gallery?.images ?? []).map((i) => i.url).filter((u): u is string => !!u),
      ageRestriction: orNull(good?.highlights?.ageRestriction),
      doorTime: orNull(good?.highlights?.doorTime),
      durationMinutes: good?.highlights?.durationInMinutes ?? null,
      refund: good?.refundPolicy
        ? { policy: orNull(good.refundPolicy.policyType), allowed: good.refundPolicy.isRefundAllowed ?? null, days: good.refundPolicy.validDays ?? null }
        : null,
      performers: [...(c.performers?.headliners ?? []), ...(c.performers?.supporters ?? [])].map((p) => p.name).filter((n) => n !== ""),
      faqs: (widgets?.faqs ?? []).map((f) => ({ question: f.question.trim(), answer: plain(f.answer) })),
      agenda: (widgets?.agenda?.tabs ?? []).flatMap((t) =>
        t.slots.map((s) => ({ title: s.title.trim(), start: orNull(s.startTime), end: orNull(s.endTime), description: s.description ? plain(s.description) || null : null })),
      ),
      checkout: {
        ticketsBy: orNull(b.ticketsBy),
        externalTickets: b.hasExternalTickets ?? null,
        reservedSeating: b.eventHasReservedSeating ?? null,
        timedEntry: b.isTimedEntry ?? null,
        donation: b.hasDonationTicketsAvailable ?? null,
        seriesId: orNull(b.seriesId),
      },
    };
  },
});
