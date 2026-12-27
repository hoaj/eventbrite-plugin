// From captures/organizer-show/GET-api-organizer-profile-organizers-id-events.shape.json: the organiser page's own call
// for its upcoming events ("see more"). Each row carries its ticket prices and whether it is sold out.
import { z } from "zod";
import { defineOperation } from "../runtime/operation";

const text = z.string().nullable().optional();
const price = z.object({ currency: z.string(), major_value: z.string() }).nullable().optional();

export default defineOperation({
  name: "GET /api/organizer-profile/organizers/:id/events/",
  effect: "read",
  rest: {
    method: "GET",
    path: "/api/organizer-profile/organizers/:id/events/",
    query: (v) => ({ page: v.page, pageSize: v.pageSize }),
  },
  variables: z.object({ id: z.string().regex(/^\d+$/), page: z.string(), pageSize: z.string() }),
  response: z.object({
    total: z.number(),
    hasMore: z.boolean(),
    events: z.array(
      z.object({
        id: z.string().min(1),
        name: z.string().min(1),
        summary: text,
        url: z.string().min(1),
        start_date: z.string().min(1),
        start_time: text,
        end_date: text,
        end_time: text,
        timezone: z.string(),
        is_online_event: z.boolean(),
        is_cancelled: z.boolean().nullable().optional(),
        event_sales_status: z.object({ sales_status: text }).nullable().optional(),
        ticket_availability: z
          .object({
            is_sold_out: z.boolean().nullable().optional(),
            is_free: z.boolean().nullable().optional(),
            minimum_ticket_price: price,
            maximum_ticket_price: price,
            available_minimum_ticket_price: price,
            available_maximum_ticket_price: price,
          })
          .nullable()
          .optional(),
        image: z.object({ url: text }).nullable().optional(),
        primary_venue: z
          .object({
            name: text,
            address: z
              .object({ localized_address_display: text, city: text, country: text, latitude: text, longitude: text })
              .nullable()
              .optional(),
          })
          .nullable()
          .optional(),
      }),
    ),
  }),
  needs: {
    id: { from: "GET /e/:id", pick: (r) => r.next.props.pageProps.context.basicInfo.organizer?.id },
    page: { value: "1" },
    pageSize: { value: "50" },
  },
});
