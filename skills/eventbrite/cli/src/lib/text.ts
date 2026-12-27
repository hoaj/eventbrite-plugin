// Small helpers the commands share to turn Eventbrite's page values into plain output.

/** A number from Eventbrite's text ("13.96", "55.68"), or null. */
export const num = (s: string | number | null | undefined): number | null =>
  s == null || s === "" || Number.isNaN(Number(s)) ? null : Number(s);

/** A local date and time from Eventbrite's list rows ("2027-01-09" and "18:00" or "18:00:00") as "2027-01-09T18:00". */
export function at(date: string | null | undefined, time: string | null | undefined): string | null {
  if (!date) return null;
  return time ? `${date}T${time.slice(0, 5)}` : date;
}

/** A count as the organiser page shows it ("192", "4.2k", "1.1m"), or null. */
export function count(s: string | number | null | undefined): number | null {
  if (typeof s === "number") return s;
  const m = s?.trim().toLowerCase().replace(/,/g, "").match(/^(\d+(?:\.\d+)?)\s*([km])?$/);
  if (!m) return null;
  return Math.round(Number(m[1]) * (m[2] === "k" ? 1_000 : m[2] === "m" ? 1_000_000 : 1));
}

/** HTML as plain text: one line per paragraph or line break. */
export function plain(html: string): string {
  return html
    .replace(/<br\s*\/?>|<\/(p|div|li|h[1-6])>/gi, "\n")
    .replace(/<[^>]+>/g, "")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&#x27;/g, "'")
    .split("\n")
    .map((l) => l.trim())
    .filter((l) => l !== "")
    .join("\n");
}
