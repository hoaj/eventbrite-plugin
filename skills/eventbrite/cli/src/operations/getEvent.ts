// From captures/event-show/GET-e-id.shape.json: the event page is a Next.js page whose __NEXT_DATA__ carries the event.
// GET /e/:id redirects to the event's own page, on its country domain when that is not .com (site.redirectHosts).
import { z } from "zod";
import { defineOperation } from "../runtime/operation";

const text = z.string().nullable().optional();
const when = z.object({ timezone: z.string(), local: z.string(), utc: z.string() });
const flag = z.boolean().nullable().optional();
const int = z.number().nullable().optional();

export default defineOperation({
  name: "GET /e/:id",
  effect: "read",
  rest: { method: "GET", path: "/e/:id" },
  html: { fields: { next: { css: "script#__NEXT_DATA__", json: true } } },
  variables: z.object({ id: z.string().regex(/^\d+$/) }),
  response: z.object({
    next: z.object({
      props: z.object({
        pageProps: z.object({
          context: z.object({
            basicInfo: z.object({
              id: z.string().min(1),
              name: z.string().min(1),
              summary: text,
              startDate: when,
              endDate: when.nullable().optional(),
              isFree: z.boolean(),
              currency: text,
              url: z.string().min(1),
              status: z.string(),
              isOnline: z.boolean(),
              locale: text,
              created: text,
              ticketsBy: text,
              hasExternalTickets: flag,
              eventHasReservedSeating: flag,
              isTimedEntry: flag,
              hasDonationTicketsAvailable: flag,
              seriesId: text,
              organizer: z
                .object({
                  id: z.string(),
                  // Some organisers have no name (Eventbrite sends null).
                  name: text,
                  url: text,
                  verified: flag,
                  verifiedBadgeType: text,
                  numEvents: int,
                  totalAttendees: int,
                  hostingSince: int,
                })
                .nullable()
                .optional(),
              venue: z
                .object({
                  name: text,
                  address: z
                    .object({
                      localizedMultiLineAddressDisplay: z.array(z.string()).nullable().optional(),
                      city: text,
                      country: text,
                      latitude: text,
                      longitude: text,
                    })
                    .nullable()
                    .optional(),
                })
                .nullable()
                .optional(),
            }),
            gallery: z.object({ images: z.array(z.object({ url: text })) }).nullable().optional(),
            tags: z
              .array(
                z.object({
                  trackingAction: z.string(),
                  text: z.object({ text: z.string(), placeholders: z.record(z.string(), z.string()).optional() }),
                }),
              )
              .optional(),
            goodToKnow: z
              .object({
                highlights: z.object({ ageRestriction: text, doorTime: text, durationInMinutes: int }).nullable().optional(),
                refundPolicy: z.object({ policyType: text, isRefundAllowed: flag, validDays: int }).nullable().optional(),
              })
              .nullable()
              .optional(),
            performers: z
              .object({ headliners: z.array(z.object({ name: z.string() })).optional(), supporters: z.array(z.object({ name: z.string() })).optional() })
              .nullable()
              .optional(),
            taxonomies: z.object({ category: text, subcategory: text, format: text }).nullable().optional(),
            structuredContent: z
              .object({
                modules: z.array(z.object({ type: z.string(), text: text })),
                widgets: z
                  .object({
                    faqs: z.array(z.object({ question: z.string(), answer: z.string() })).nullable().optional(),
                    agenda: z
                      .object({
                        tabs: z.array(
                          z.object({ slots: z.array(z.object({ title: z.string(), startTime: text, endTime: text, description: text })) }),
                        ),
                      })
                      .nullable()
                      .optional(),
                  })
                  .nullable()
                  .optional(),
              })
              .nullable()
              .optional(),
            salesStatus: z.object({ salesStatus: text, startSalesDate: when.nullable().optional() }).nullable().optional(),
            seo: z
              .object({ offersSchema: z.array(z.object({ lowPrice: text, highPrice: text, priceCurrency: text, availability: text, availabilityEnds: text })).nullable().optional() })
              .nullable()
              .optional(),
          }),
        }),
      }),
    }),
  }),
  needs: { id: { from: "GET /d/:place/:filter/", pick: (r) => r.server.search_data.events.results[0]?.id } },
});
