// Eventbrite answers an unknown place, event or organiser with 404 (the organiser API with 503): the user's input
// (exit 2), not Drift. Only a 404 is turned into an input error; every other failure passes through unchanged.
import { describe, expect, test } from "bun:test";
import { Failure } from "../src/runtime/envelope";
import type { CommandCtx } from "../src/runtime/command";
import eventSearch from "../src/commands/event-search";
import eventShow from "../src/commands/event-show";
import organizerShow from "../src/commands/organizer-show";
import organizerEvents from "../src/commands/organizer-events";

const failing = (fingerprint: string): CommandCtx => ({
  call: (async () => {
    throw new Failure("drift", "the site no longer serves this request", { fingerprint });
  }) as CommandCtx["call"],
  session: { ids: {} },
  note: () => {},
});
const kind = (p: Promise<unknown>) => p.then(() => "ok", (e) => (e instanceof Failure ? e.kind : "thrown"));

describe("a 404 for what the user named is an input error", () => {
  const cases = [
    ["event search", () => eventSearch.run({ place: "nowhere--atlantis", free: false, paid: false, page: 1 }, failing("eventbrite:eventbrite:GET /d/{place}/{filter}/:http::404"))],
    ["event show", () => eventShow.run({ id: "123" }, failing("eventbrite:eventbrite:GET /e/{id}:http::404"))],
    ["organizer show", () => organizerShow.run({ id: "1" }, failing("eventbrite:eventbrite:GET /o/{id}:http::404"))],
    ["organizer events", () => organizerEvents.run({ id: "1", page: 1 }, failing("eventbrite:eventbrite:GET /api/organizer-profile/organizers/{id}/events/:http::404"))],
  ] as const;
  for (const [name, run] of cases) test(name, async () => expect(await kind(run())).toBe("input"));

  test("any other Drift stays Drift", async () => {
    expect(await kind(eventShow.run({ id: "123" }, failing("eventbrite:eventbrite:GET /e/{id}:http::410")))).toBe("drift");
    expect(await kind(eventSearch.run({ place: "denmark--copenhagen", free: false, paid: false, page: 1 }, failing("eventbrite:eventbrite:GET /d/{place}/{filter}/:zod:server:invalid_type")))).toBe("drift");
  });
});

describe("event search: price filter", () => {
  const seen: unknown[] = [];
  const recording: CommandCtx = {
    call: (async (_op: unknown, vars: unknown) => {
      seen.push(vars);
      return { server: { search_data: { events: { pagination: { page_number: 1, page_count: 1, object_count: 0 }, results: [] } } } };
    }) as CommandCtx["call"],
    session: { ids: {} },
    note: () => {},
  };
  test("--paid reads the paid listing, --free the free one", async () => {
    await eventSearch.run({ place: "copenhagen", free: false, paid: true, page: 1 }, recording);
    await eventSearch.run({ place: "copenhagen", free: true, paid: false, page: 1 }, recording);
    expect(seen.map((v) => (v as { filter: string }).filter)).toEqual(["paid--events", "free--events"]);
  });
  test("both at once is an input error", async () => {
    expect(await kind(eventSearch.run({ place: "copenhagen", free: true, paid: true, page: 1 }, recording))).toBe("input");
  });
});
