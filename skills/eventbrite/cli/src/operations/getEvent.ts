// From captures/event-show/GET-e-id.shape.json: the event page is a Next.js page whose __NEXT_DATA__ carries the event.
// GET /e/:id redirects to the event's own page, on its country domain when that is not .com (site.redirectHosts).
import { z } from "zod";
import { defineOperation } from "../runtime/operation";

const text = z.string().nullable().optional();
const when = z.object({ timezone: z.string(), local: z.string(), utc: z.string() });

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
              organizer: z
                .object({ id: z.string(), name: z.string(), url: text, verified: z.boolean().nullable().optional() })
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
            taxonomies: z.object({ category: text, subcategory: text, format: text }).nullable().optional(),
            structuredContent: z
              .object({ modules: z.array(z.object({ type: z.string(), text: text })) })
              .nullable()
              .optional(),
            salesStatus: z.object({ salesStatus: text }).nullable().optional(),
            seo: z
              .object({ offersSchema: z.array(z.object({ lowPrice: text, highPrice: text, priceCurrency: text })).nullable().optional() })
              .nullable()
              .optional(),
          }),
        }),
      }),
    }),
  }),
  needs: { id: { from: "GET /d/:place/:filter/", pick: (r) => r.server.search_data.events.results[0]?.id } },
});
