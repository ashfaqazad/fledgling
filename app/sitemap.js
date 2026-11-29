import { SITEMAP_PAGES } from "@/utils/seo";
import { getSiteUrl } from "@/utils/site";

/** sitemap.xml: the public pages with content of their own (utils/seo.js). */
export default function sitemap() {
  const siteUrl = getSiteUrl();
  const builtAt = new Date();
  return SITEMAP_PAGES.map(({ path, lastModified, changeFrequency, priority }) => ({
    url: `${siteUrl}${path}`,
    lastModified: lastModified ? new Date(`${lastModified}T00:00:00Z`) : builtAt,
    changeFrequency,
    priority,
  }));
}
