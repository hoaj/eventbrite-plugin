import { z } from "zod";
import { defineCommand, inputFailure } from "../runtime/command";
import { Failure } from "../runtime/envelope";
import getEvent from "../operations/getEvent";

const num = (s: string | null | undefined) => (s == null || s === "" || Number.isNaN(Number(s)) ? null : Number(s));
const when = z.object({ local: z.string(), utc: z.string(), timezone: z.string() });

/** The description modules' HTML as plain text: one line per paragraph or line break. */
function plain(html: string): string {
  return html
    .replace(/<br\s*\/?>|<\/(p|div|li|h[1-6])>/gi, "\n")
    .replace(/<[^>]+>/g, "")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&#x27;/g, "'")
    .split("\n")
    .map((l) => l.trim())
    .filter((l) => l !== "")
    .join("\n");
}

export default defineCommand({
  name: "event show",
  summary: "One event with its price, organiser, venue and description",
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
    url: z.string().min(1),
    organizer: z.object({ id: z.string(), name: z.string(), url: z.string().nullable(), verified: z.boolean().nullable() }).nullable(),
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
    const offer = c.seo?.offersSchema?.[0];
    const a = b.venue?.address;
    const description = (c.structuredContent?.modules ?? [])
      .filter((m) => m.type === "text" && m.text)
      .map((m) => plain(m.text!))
      .filter((t) => t !== "")
      .join("\n\n");
    const tz = (w: { local: string; utc: string; timezone: string }) => ({ local: w.local, utc: w.utc, timezone: w.timezone });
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
      url: b.url,
      organizer: b.organizer ? { id: b.organizer.id, name: b.organizer.name, url: b.organizer.url ?? null, verified: b.organizer.verified ?? null } : null,
      venue: b.venue
        ? { name: b.venue.name ?? null, address: a?.localizedMultiLineAddressDisplay ?? [], city: a?.city || null, country: a?.country || null, lat: num(a?.latitude), lng: num(a?.longitude) }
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
    };
  },
});
