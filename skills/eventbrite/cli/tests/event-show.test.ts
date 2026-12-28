// Mapping of the event page into `event show`'s output, from a minimal page.
import { describe, expect, test } from "bun:test";
import type { CommandCtx } from "../src/runtime/command";
import eventShow from "../src/commands/event-show";

const at = (utc: string) => ({ timezone: "Europe/Copenhagen", local: utc.replace("Z", ""), utc });
const page = (startSalesDate: unknown) => ({
  next: {
    props: {
      pageProps: {
        context: {
          basicInfo: { id: "1", name: "E", url: "https://www.eventbrite.com/e/1", status: "live", isOnline: false, isFree: true, startDate: at("2027-01-03T17:00:00Z") },
          salesStatus: { salesStatus: "on_sale", startSalesDate },
        },
      },
    },
  },
});
const ctx = (p: unknown): CommandCtx => ({ call: (async () => p) as CommandCtx["call"], session: { ids: {} }, note: () => {} });

describe("event show: salesStart", () => {
  test("a real sales start is kept", async () => {
    const r = (await eventShow.run({ id: "1" }, ctx(page(at("2026-12-01T10:00:00Z"))))) as { salesStart: unknown };
    expect(r.salesStart).toEqual({ local: "2026-12-01T10:00:00", utc: "2026-12-01T10:00:00Z", timezone: "Europe/Copenhagen" });
  });
  test("Eventbrite's 1970-01-01 (no sales start set) is null", async () => {
    const epoch = { timezone: "Europe/Copenhagen", local: "1970-01-01T00:00:00", utc: "1969-12-31T23:00:00Z" };
    expect(((await eventShow.run({ id: "1" }, ctx(page(epoch)))) as { salesStart: unknown }).salesStart).toBeNull();
  });
});

describe("an organiser without a name", () => {
  const organizer = { id: "42", name: null, url: "https://www.eventbrite.co.uk/o/42", verified: false, verifiedBadgeType: "", numEvents: 7, hostingSince: 4, totalAttendees: 1556 };
  const withOrganizer = () => {
    const p = page(at("2026-12-01T10:00:00Z"));
    (p.next.props.pageProps.context.basicInfo as Record<string, unknown>).organizer = organizer;
    return p;
  };
  test("the event page's Contract accepts it", async () => {
    const { default: getEvent } = await import("../src/operations/getEvent");
    expect(getEvent.response.safeParse(withOrganizer()).success).toBe(true);
  });
  test("event show prints the organiser with name null", async () => {
    const r = (await eventShow.run({ id: "1" }, ctx(withOrganizer()))) as { organizer: { id: string; name: unknown } };
    expect(r.organizer.id).toBe("42");
    expect(r.organizer.name).toBeNull();
    expect(eventShow.output!.safeParse(r).success).toBe(true);
  });
  test("organizer show's Contract accepts a profile without a name", async () => {
    const { default: getOrganizer } = await import("../src/operations/getOrganizer");
    expect(getOrganizer.response.safeParse({ next: { props: { pageProps: { organizer: { id: "42", name: null } } } } }).success).toBe(true);
  });
});
