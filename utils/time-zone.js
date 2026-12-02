import "server-only";

import { cookies } from "next/headers";

import { TIME_ZONE_COOKIE, validTimeZone } from "./dates.js";

/**
 * The viewer's time zone, from the cookie the browser sets
 * (components/site/TimeZoneSync.jsx), so days, streaks and dates follow the
 * viewer's own calendar. "UTC" until that cookie is set, or if it isn't valid.
 */
export async function getTimeZone() {
  const store = await cookies();
  return validTimeZone(store.get(TIME_ZONE_COOKIE)?.value) ?? "UTC";
}
