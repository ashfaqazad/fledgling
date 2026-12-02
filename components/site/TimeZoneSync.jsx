"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

import { TIME_ZONE_COOKIE } from "@/utils/dates";

function readCookie() {
  const prefix = `${TIME_ZONE_COOKIE}=`;
  return document.cookie
    .split("; ")
    .find((part) => part.startsWith(prefix))
    ?.slice(prefix.length);
}

/**
 * Tells the server the browser's time zone in a cookie, so the dashboard
 * counts days, streaks and dates on the viewer's own calendar instead of UTC
 * (utils/time-zone.js). On the first visit, or after the time zone changes
 * (travel), the page is refreshed once to show them that way.
 */
export function TimeZoneSync() {
  const router = useRouter();

  useEffect(() => {
    let timeZone;
    try {
      timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;
    } catch {
      return;
    }
    if (!timeZone || readCookie() === timeZone) return;

    const secure = window.location.protocol === "https:" ? "; secure" : "";
    document.cookie = `${TIME_ZONE_COOKIE}=${timeZone}; path=/dashboard; max-age=31536000; samesite=lax${secure}`;
    // Only refresh if the cookie was kept (blocked cookies would refresh on every visit).
    if (readCookie() === timeZone) router.refresh();
  }, [router]);

  return null;
}
