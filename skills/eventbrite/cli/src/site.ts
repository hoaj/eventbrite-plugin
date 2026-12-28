// The site this CLI skill wraps. Written by add-skill, then edited by the agent from the Capture.
// auth "none": Eventbrite's search and event pages carry their data in the page itself, with no sign-in and no cookie.
import { defineSite, type Auth } from "./runtime/site";

const robots = "Eventbrite's robots.txt forbids it";

export default defineSite({
  plugin: "eventbrite",
  skill: "eventbrite",
  repo: "hoaj/eventbrite-plugin",
  version: "0.2.0",
  generatedWith: "0.35.6",
  origin: "https://www.eventbrite.com",
  graphqlPath: "/graphql",
  auth: "none" as Auth,
  needsChrome: false,
  // Whether the plugin repo's daily drift check (.github/workflows/drift-check.yml) runs this skill's read-only `check`. add-skill
  // asks; false keeps the skill out of it (a site that must not see traffic from CI, a short-lived sign-in).
  dailyCheck: true,
  // Each event lives on one country domain (a Danish organiser's on www.eventbrite.dk); the others redirect there.
  redirectHosts: /^www\.eventbrite\.(com|[a-z]{2}|co\.[a-z]{2}|com\.[a-z]{2})$/,
  readOnlyRequests: [],
  never: [
    { path: "/*checkout*", why: "Buying or registering for tickets" },
    { path: "/tickets-external*", why: "Buying tickets from another seller" },
    { method: "POST", path: "/*/follow*", why: "Following an organiser or an event on the user's behalf" },
    { method: "POST", path: "/*/contact*", why: "Contacting an organiser: messages reach real people" },
    { path: "/api/v3/destination/events*", why: `Event details through this API: ${robots}` },
    { path: "/api/v3/promoted/events*", why: `Promoted events: ${robots}` },
    { path: "/api/v3/log_engagement*", why: `Engagement logging: ${robots}` },
    { path: "/api/v3/destination/search/log_requests*", why: `Search logging: ${robots}` },
    { path: "/api/v3/creator-quality-signal/organizer/*", why: `Organiser quality signals: ${robots}` },
    { path: "/api/v3/feedback-service*", why: `The feedback service: ${robots}` },
    { path: "/feedback-service*", why: `The feedback service: ${robots}` },
    { path: "/land-browse-bff*", why: robots },
    { path: "/esi_cache/*", why: robots },
    { path: "/upload/*", why: robots },
    { path: "/login/*", why: robots },
    { path: "/signin/*", why: robots },
    { path: "/logout/*", why: robots },
  ],
});
