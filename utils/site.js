/**
 * Site-wide constants and the public URL of the current deployment.
 * Safe to import from server and client code (no secrets here).
 */

export const SITE = {
  name: "AI Mock Interview",
  // The home page title is "name · tagline": keep it within about 60 characters, where Google cuts titles off.
  tagline: "Free interview practice with AI feedback",
  // Search results show about 155 characters of a description.
  description:
    "Free AI mock interviews for any role. Get questions tailored to your resume, answer out loud or by typing, and get scored feedback on every answer.",
  repoUrl: "https://github.com/yuvrajtiwary-bitmesraece/AI-Mock-Interview",
  author: { name: "Yuvraj Tiwary", url: "https://github.com/yuvrajtiwary-bitmesraece" },
  keywords: [
    "AI mock interview",
    "mock interview",
    "free mock interview",
    "AI interview practice",
    "interview preparation",
    "technical interview",
    "behavioral interview",
    "system design interview",
    "HR interview",
    "interview feedback",
  ],
  themeColor: "#09090b",
};

/**
 * Absolute URL of this deployment, used for canonical links, Open Graph
 * images and the sitemap.
 *
 * Order: NEXT_PUBLIC_SITE_URL (set it when you use a custom domain), then the
 * Vercel production domain, then the Vercel preview URL, then localhost.
 */
export function getSiteUrl() {
  const explicit = process.env.NEXT_PUBLIC_SITE_URL;
  if (explicit) return explicit.replace(/\/+$/, "");

  if (process.env.VERCEL_ENV === "production" && process.env.VERCEL_PROJECT_PRODUCTION_URL) {
    return `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`;
  }
  if (process.env.VERCEL_URL) return `https://${process.env.VERCEL_URL}`;

  return `http://localhost:${process.env.PORT || 3000}`;
}
