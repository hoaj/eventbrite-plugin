import { z } from "zod";
import { defineCommand, inputFailure } from "../runtime/command";
import { Failure } from "../runtime/envelope";
import getOrganizer from "../operations/getOrganizer";
import { count, plain } from "../lib/text";

export default defineCommand({
  name: "organizer show",
  summary: "An organiser's profile: followers, events and attendees hosted, years, website, social links and bio",
  args: z.object({ id: z.string().regex(/^\d+$/, "the organiser's number").describe("the organiser's id, as `event show` gives it (organizer.id)") }),
  uses: [getOrganizer],
  output: z.object({
    id: z.string().min(1),
    name: z.string().nullable(),
    url: z.string().nullable(),
    verified: z.boolean().nullable(),
    image: z.string().nullable(),
    bio: z.string().nullable(),
    followers: z.number().nullable(),
    totalEvents: z.number().nullable(),
    attendeesHosted: z.number().nullable(),
    hostingYears: z.number().nullable(),
    website: z.string().nullable(),
    socials: z.record(z.string(), z.string()),
    upcomingTotal: z.number().nullable(),
  }),
  run: async ({ id }, { call }) => {
    // As for event show: no list of every organiser exists, so a 404 for the id is the user's input (exit 2).
    const page = await call(getOrganizer, { id }).catch((e) => {
      if (e instanceof Failure && e.kind === "drift" && e.fingerprint?.endsWith(":http::404")) inputFailure("No organiser with that --id: take one from `event show`.");
      throw e;
    });
    const p = page.next.props.pageProps;
    const o = p.organizer;
    const m = o.metrics;
    const { website, ...rest } = o.socials ?? {};
    const socials = Object.fromEntries(Object.entries(rest).filter((e): e is [string, string] => !!e[1]));
    return {
      id: o.id,
      name: o.name || null,
      url: o.profilePageUrl ?? null,
      verified: o.verified ?? null,
      image: o.avatarUrl ?? null,
      bio: o.bio ? plain(o.bio) || null : null,
      followers: count(m?.followers),
      totalEvents: count(m?.totalEvents),
      attendeesHosted: count(m?.attendeesHosted),
      // "4 years"
      hostingYears: count(String(m?.hostingYears ?? "").replace(/\s*years?$/i, "")),
      website: website || null,
      socials,
      upcomingTotal: p.upcomingEventsTotal ?? null,
    };
  },
});
