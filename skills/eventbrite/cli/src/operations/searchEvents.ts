// From captures/event-search/GET-d-id-id.shape.json: the search page carries its results in window.__SERVER_DATA__.
import { z } from "zod";
import { defineOperation } from "../runtime/operation";

const text = z.string().nullable().optional();

export default defineOperation({
  name: "GET /d/:place/:filter/",
  effect: "read",
  rest: {
    method: "GET",
    path: "/d/:place/:filter/",
    // A keyword in q redirects, on the origin, to /d/<place>/<keyword>/ (free--events/<keyword>/, paid--events/<keyword>/), keeping the query.
    query: (v) => ({ q: v.q, page: v.page, start_date: v.start_date, end_date: v.end_date }),
  },
  html: { fields: { server: { css: "script", jsVar: "__SERVER_DATA__" } } },
  variables: z.object({
    place: z.string().min(1),
    filter: z.enum(["all-events", "free--events", "paid--events"]),
    q: z.string().min(1).optional(),
    page: z.string().optional(),
    start_date: z.string().optional(),
    end_date: z.string().optional(),
  }),
  response: z.object({
    server: z.object({
      search_data: z.object({
        events: z.object({
          pagination: z.object({ page_number: z.number(), page_count: z.number(), object_count: z.number() }),
          results: z.array(
            z.object({
              id: z.string().min(1),
              name: z.string().min(1),
              summary: text,
              start_date: z.string().min(1),
              start_time: z.string().nullable(),
              end_date: text,
              end_time: text,
              timezone: z.string().min(1),
              is_online_event: z.boolean(),
              is_cancelled: z.boolean().nullable().optional(),
              url: z.string().min(1),
              primary_organizer_id: text,
              tags: z.array(z.object({ display_name: z.string() })).optional(),
              image: z.object({ url: text }).nullable().optional(),
              primary_venue: z
                .object({
                  name: text,
                  address: z
                    .object({
                      localized_address_display: text,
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
          ),
        }),
      }),
    }),
  }),
  needs: { place: { value: "denmark--copenhagen" }, filter: { value: "all-events" } },
});
