---
name: eventbrite
description: "Use when the user wants to find public Eventbrite events in a place (by keyword, free or paid only, or dates), read one event's price, sales window, organiser, venue, lineup, FAQ and agenda, or look up an organiser's profile and upcoming events, through the eventbrite CLI. Reads only; no sign-in."
---
<!-- version: 0.2.0 -->

# eventbrite

- `bin/eventbrite` (`bin/eventbrite.exe` on Windows) in this skill's folder is a CLI for https://www.eventbrite.com; below, `eventbrite` means that path. Every command prints exactly one JSON document on stdout; progress goes to stderr.
- Write commands (marked in the table) print a dry run without `--confirm`. Show the user the dry run and get an explicit yes before rerunning with `--confirm`.
- A Task that spans several logins or sites is never one command: chain commands from each CLI skill.
- Session, network and input failures are handled here. Only Drift, bugs (a bot block that keeps happening is one), and missing Tasks go to the `eventbrite-feedback` skill.

## Commands

<!-- commands:start -->
| Command | Flags | Does |
|---|---|---|
| `eventbrite event search` | `--place <place>` the place as in Eventbrite's search addresses: denmark--copenhagen, germany--berlin, united-kingdom--london, online<br>`[--keyword <keyword>]` search words, e.g. jazz or stand up comedy<br>`[--free]` only free events<br>`[--paid]` only events with paid tickets<br>`[--from <from>]` first day, YYYY-MM-DD<br>`[--to <to>]` last day, YYYY-MM-DD<br>`[--page <n>]` the page of 20 results, from 1 | Upcoming events in a place, 20 a page, optionally by keyword, free or paid only, or between dates |
| `eventbrite event show` | `--id <id>` the event's id, as `event search` lists it | One event with its price, sales window, organiser, venue, description, lineup, FAQ and agenda |
| `eventbrite organizer events` | `--id <id>` the organiser's id, as `event show` gives it (organizer.id)<br>`[--page <n>]` the page of 50 events, from 1 | An organiser's upcoming events with price and sold-out status, 50 a page |
| `eventbrite organizer show` | `--id <id>` the organiser's id, as `event show` gives it (organizer.id) | An organiser's profile: followers, events and attendees hosted, years, website, social links and bio |
<!-- commands:end -->

Built-ins: `help` (commands, flags, exit codes as JSON; `<command> --help` prints one command's flags), `check [--op <name>] [--writes]`, `doctor`, `version`, and `login` when the site needs one. Global flags: `--account <id>`, `--confirm`.

Run the command the user's question needs. There is no setup step; recover only on failure.

## When it fails

A failure is `{"error": {"kind", "message", "next", ...}}` with a fixed exit code. Do what `next` says:

| Exit / case | kind | Do |
|---|---|---|
| `bin/eventbrite` missing | | Run `bash <this skill's folder>/install.sh` once (Git Bash on Windows), then retry |
| 1 | bug | Tell the user and offer to file it with `eventbrite-feedback`, passing the envelope. File only on a yes |
| 2 | input | Fix the flags (see `eventbrite help`) |
| 2, error lists accounts | input | Ask the user which account, then pass `--account <id>` on this and later calls |
| 3 | drift | Stop. Offer to file it with `eventbrite-feedback`, passing the envelope. File only on a yes |
| 4 | session | Run `eventbrite login`; the user signs in in the Chrome window; rerun the command (only skills with `login` exit 4) |
| 5 | network | Tell the user the site isn't responding, and stop |
| 5, error has `blocked` | network | Tell the user the site refused the request as automated traffic, and stop; do not retry to find out. Ask the user whether it happens every time; if so, offer a bug report with `eventbrite-feedback` (the site blocks the CLI). File only on a yes |
| 5, `blocked` is `sign-in-wall` | network | Tell the user the site showed its sign-in page instead, as it does to busy signed-out visitors, and stop; do not retry now or work around it. Try again in a few hours; offer a bug report only if it still happens after a day |
| The CLI can't do what the user asked | | Offer a feature request with `eventbrite-feedback` |
| The user asks whether it works, or a failure looks odd | | Run `eventbrite check` and report what it prints |

On Drift the site has changed away from what the CLI understands. Stop the task there. Answer only from what the CLI returns: never work around Drift with `curl`, raw API calls or the browser, because that answer would rest on a response nobody has checked.

## When NOT to use

- Anything that needs an Eventbrite account: the user's tickets, orders, following, or organising events.
- Anything the Commands table does not list: offer a feature request instead of improvising, except what the lines at the end of this list name, which the user always does on the site.
- Bulk scraping or automated polling of the site.
<!-- never:start -->
- Buying or registering for tickets. The CLI never sends `/*checkout*`; the user does it on the site.
- Buying tickets from another seller. The CLI never sends `/tickets-external*`; the user does it on the site.
- Following an organiser or an event on the user's behalf. The CLI never sends `POST /*/follow*`; the user does it on the site.
- Contacting an organiser: messages reach real people. The CLI never sends `POST /*/contact*`; the user does it on the site.
- Event details through this API: Eventbrite's robots.txt forbids it. The CLI never sends `/api/v3/destination/events*`; the user does it on the site.
- Promoted events: Eventbrite's robots.txt forbids it. The CLI never sends `/api/v3/promoted/events*`; the user does it on the site.
- Engagement logging: Eventbrite's robots.txt forbids it. The CLI never sends `/api/v3/log_engagement*`; the user does it on the site.
- Search logging: Eventbrite's robots.txt forbids it. The CLI never sends `/api/v3/destination/search/log_requests*`; the user does it on the site.
- Organiser quality signals: Eventbrite's robots.txt forbids it. The CLI never sends `/api/v3/creator-quality-signal/organizer/*`; the user does it on the site.
- The feedback service: Eventbrite's robots.txt forbids it. The CLI never sends `/api/v3/feedback-service*`; the user does it on the site.
- The feedback service: Eventbrite's robots.txt forbids it. The CLI never sends `/feedback-service*`; the user does it on the site.
- Eventbrite's robots.txt forbids it. The CLI never sends `/land-browse-bff*`; the user does it on the site.
- Eventbrite's robots.txt forbids it. The CLI never sends `/esi_cache/*`; the user does it on the site.
- Eventbrite's robots.txt forbids it. The CLI never sends `/upload/*`; the user does it on the site.
- Eventbrite's robots.txt forbids it. The CLI never sends `/login/*`; the user does it on the site.
- Eventbrite's robots.txt forbids it. The CLI never sends `/signin/*`; the user does it on the site.
- Eventbrite's robots.txt forbids it. The CLI never sends `/logout/*`; the user does it on the site.
<!-- never:end -->
