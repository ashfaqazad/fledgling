/**
 * Date helpers. Before 1.1 the app stored creation dates as DD-MM-YYYY text
 * (createdAt); newer rows also have a real timestamp (createdOn).
 *
 * Days the viewer sees (on cards, streaks, the activity grid) are calendar days
 * in their own time zone, which the browser sends in the TIME_ZONE_COOKIE
 * (components/site/TimeZoneSync.jsx). The server works out those days and hands
 * components plain "YYYY-MM-DD" strings, so the server and browser render the same text.
 * Pure functions, covered by unit tests.
 */

const pad = (value) => String(value).padStart(2, "0");

/** The cookie holding the viewer's IANA time zone, such as "Asia/Kolkata". */
export const TIME_ZONE_COOKIE = "tz";

// One formatter per time zone: building one is far slower than using it.
const dayFormats = new Map();

function dayFormat(timeZone) {
  let format = dayFormats.get(timeZone);
  if (!format) {
    // en-CA formats dates as YYYY-MM-DD. Throws a RangeError for an unknown time zone.
    format = new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" });
    dayFormats.set(timeZone, format);
  }
  return format;
}

/** `value` if it's a time zone this runtime knows, such as "Asia/Kolkata", otherwise null. */
export function validTimeZone(value) {
  if (typeof value !== "string" || value.length === 0 || value.length > 64) return null;
  try {
    dayFormat(value);
    return value;
  } catch {
    return null;
  }
}

/** The calendar day of `date` in `timeZone`, as "YYYY-MM-DD". */
export function dayIn(date, timeZone = "UTC") {
  const parts = Object.fromEntries(dayFormat(timeZone).formatToParts(date).map(({ type, value }) => [type, value]));
  return `${parts.year}-${parts.month}-${parts.day}`;
}

/**
 * The day a row was created, as "YYYY-MM-DD" in `timeZone`, or null. Rows from
 * before 1.1 only stored the day, not the time, so their day is used as it is.
 */
export function createdDay(row, timeZone = "UTC") {
  if (row?.createdOn) {
    const date = new Date(row.createdOn);
    if (!Number.isNaN(date.getTime())) return dayIn(date, timeZone);
  }
  const legacy = parseLegacyDate(row?.createdAt);
  return legacy ? legacy.toISOString().slice(0, 10) : null;
}

/** Formats `date` as DD-MM-YYYY in UTC, the format of the createdAt column. */
export function toLegacyDateString(date) {
  return `${pad(date.getUTCDate())}-${pad(date.getUTCMonth() + 1)}-${date.getUTCFullYear()}`;
}

/** Parses DD-MM-YYYY text into a Date at midnight UTC, or null if it isn't a valid date. */
export function parseLegacyDate(text) {
  const match = /^(\d{2})-(\d{2})-(\d{4})$/.exec(String(text ?? "").trim());
  if (!match) return null;

  const [, day, month, year] = match.map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  // Reject impossible dates such as 31-02-2026, which Date would roll over.
  return date.getUTCDate() === day && date.getUTCMonth() === month - 1 ? date : null;
}

/** When a row was created: its createdOn timestamp, else its createdAt text, else null. */
export function getCreatedDate(row) {
  if (row?.createdOn) {
    const date = new Date(row.createdOn);
    if (!Number.isNaN(date.getTime())) return date;
  }
  return parseLegacyDate(row?.createdAt);
}

const DISPLAY_FORMAT = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });

/** A short display date such as "21 Nov 2026", or "Unknown date". */
export function formatDisplayDate(date) {
  return date ? DISPLAY_FORMAT.format(date) : "Unknown date";
}

/** A "YYYY-MM-DD" day as a short display date such as "21 Nov 2026", or "Unknown date". */
export function formatDay(day) {
  return formatDisplayDate(typeof day === "string" && /^\d{4}-\d{2}-\d{2}$/.test(day) ? new Date(`${day}T00:00:00Z`) : null);
}
