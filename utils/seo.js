/**
 * What search engines and link previews see: per-page titles, canonical links
 * and Open Graph fields, the sitemap's page list, Search Console verification
 * and the structured data (JSON-LD) on the home page.
 *
 * Pure module (no Next.js imports), covered by unit tests.
 */

import { SITE } from "./site.js";

/** The home page's title, also the default title of link previews. */
export const HOME_TITLE = `${SITE.name} · ${SITE.tagline}`;

/** Open Graph fields every page shares. */
export const BASE_OPEN_GRAPH = { type: "website", siteName: SITE.name, locale: "en_US" };

/** The link-preview card drawn by app/opengraph-image.jsx. */
export const SHARE_IMAGE = { url: "/opengraph-image", width: 1200, height: 630, alt: `${SITE.name}: ${SITE.tagline}` };

/**
 * Metadata for one public page: title, description, canonical link and link
 * previews. Next.js replaces (doesn't merge) a layout's `openGraph` and
 * `twitter` with a page's own, so each public page sets all of them, image
 * included; without this a shared /privacy link would show the home page's
 * title and URL. Leave `title` out for the home page, which uses the layout's
 * default title.
 */
export function pageMetadata({ path, title, description = SITE.description }) {
  const fullTitle = title ? `${title} · ${SITE.name}` : HOME_TITLE;
  return {
    ...(title && { title }),
    description,
    alternates: { canonical: path },
    openGraph: { ...BASE_OPEN_GRAPH, url: path, title: fullTitle, description, images: [SHARE_IMAGE] },
    twitter: { card: "summary_large_image", title: fullTitle, description, images: [SHARE_IMAGE] },
  };
}

/** For pages that are useless as search results (sign-in, sign-up): keep them out, but follow their links. */
export const NOINDEX = { index: false, follow: true };

/** When each legal page last changed (YYYY-MM-DD): shown on the page and sent in the sitemap. */
export const LEGAL_UPDATED = { privacy: "2026-11-30", terms: "2026-11-30" };

/** "2026-11-22" -> "22 November 2026". */
export function formatDate(isoDate) {
  return new Date(`${isoDate}T00:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
}

/**
 * The pages in the sitemap: public pages with content of their own. Sign-in
 * and sign-up are left out (and marked noindex), and everything under
 * /dashboard needs an account. Without a `lastModified`, the build time is used.
 */
export const SITEMAP_PAGES = [
  { path: "", changeFrequency: "weekly", priority: 1 },
  { path: "/privacy", lastModified: LEGAL_UPDATED.privacy, changeFrequency: "yearly", priority: 0.3 },
  { path: "/terms", lastModified: LEGAL_UPDATED.terms, changeFrequency: "yearly", priority: 0.3 },
];

/**
 * Site-ownership tokens for Google Search Console and Bing Webmaster Tools,
 * from GOOGLE_SITE_VERIFICATION and BING_SITE_VERIFICATION. Undefined when
 * neither is set, so no tag is rendered.
 */
export function siteVerification(env = process.env) {
  const google = env.GOOGLE_SITE_VERIFICATION?.trim();
  const bing = env.BING_SITE_VERIFICATION?.trim();
  if (!google && !bing) return undefined;
  return { ...(google && { google }), ...(bing && { other: { "msvalidate.01": bing } }) };
}

/** What the app does, for the structured data. Keep it in line with the landing page. */
const FEATURES = [
  "Interview questions tailored to the role, the job posting and your resume",
  "Technical, behavioral, system design, HR and mixed interviews",
  "Answers by voice, transcribed by AI, or by typing",
  "Scores for relevance, depth, structure and communication on every answer",
  "A model answer and a stronger version of your own answer",
  "An AI coaching report with a practice plan",
  "A progress dashboard with score trends and a practice streak",
];

/**
 * The home page's structured data (schema.org JSON-LD): the website, the web
 * app (free, runs in a browser), its author and the FAQ shown on the page.
 * `faqs` are the page's { q, a } pairs.
 */
export function homeStructuredData(siteUrl, faqs = []) {
  const author = { "@type": "Person", "@id": `${siteUrl}/#author`, name: SITE.author.name, url: SITE.author.url };
  const graph = [
    {
      "@type": "WebSite",
      "@id": `${siteUrl}/#website`,
      url: siteUrl,
      name: SITE.name,
      alternateName: [`${SITE.name} AI Mock Interview`, SITE.formerName],
      description: SITE.description,
      inLanguage: "en",
      publisher: { "@id": author["@id"] },
    },
    {
      "@type": "WebApplication",
      "@id": `${siteUrl}/#app`,
      name: SITE.name,
      alternateName: SITE.formerName,
      url: siteUrl,
      description: SITE.description,
      image: `${siteUrl}/opengraph-image`,
      applicationCategory: "EducationalApplication",
      operatingSystem: "Any",
      browserRequirements: "Requires a modern web browser with JavaScript enabled",
      isAccessibleForFree: true,
      offers: { "@type": "Offer", price: "0", priceCurrency: "INR" },
      featureList: FEATURES,
      license: "https://opensource.org/license/mit",
      author: { "@id": author["@id"] },
    },
    author,
  ];
  if (faqs.length > 0) {
    graph.push({
      "@type": "FAQPage",
      "@id": `${siteUrl}/#faq`,
      mainEntity: faqs.map(({ q, a }) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a } })),
    });
  }
  return { "@context": "https://schema.org", "@graph": graph };
}

/**
 * JSON for a <script type="application/ld+json">. "<" is escaped so no text
 * inside it can close the script tag.
 */
export function toJsonLd(data) {
  return JSON.stringify(data).replace(/</g, "\\u003c");
}
