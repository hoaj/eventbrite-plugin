// From captures/organizer-show/GET-o-id.shape.json: the organiser page is a Next.js page whose __NEXT_DATA__ carries the profile.
// GET /o/:id answers without the name slug; an organiser on a country domain is redirected there (site.redirectHosts).
import { z } from "zod";
import { defineOperation } from "../runtime/operation";

const text = z.string().nullable().optional();

export default defineOperation({
  name: "GET /o/:id",
  effect: "read",
  rest: { method: "GET", path: "/o/:id" },
  html: { fields: { next: { css: "script#__NEXT_DATA__", json: true } } },
  variables: z.object({ id: z.string().regex(/^\d+$/) }),
  response: z.object({
    next: z.object({
      props: z.object({
        pageProps: z.object({
          organizer: z.object({
            id: z.string().min(1),
            // Some organisers have no name (Eventbrite sends null).
            name: text,
            verified: z.boolean().nullable().optional(),
            avatarUrl: text,
            bio: text,
            profilePageUrl: text,
            metrics: z
              .object({
                followers: z.union([z.string(), z.number()]).nullable().optional(),
                hostingYears: z.union([z.string(), z.number()]).nullable().optional(),
                totalEvents: z.union([z.string(), z.number()]).nullable().optional(),
                attendeesHosted: z.union([z.string(), z.number()]).nullable().optional(),
              })
              .nullable()
              .optional(),
            socials: z.record(z.string(), z.string().nullable()).nullable().optional(),
          }),
          upcomingEventsTotal: z.number().nullable().optional(),
        }),
      }),
    }),
  }),
  needs: { id: { from: "GET /e/:id", pick: (r) => r.next.props.pageProps.context.basicInfo.organizer?.id } },
});
