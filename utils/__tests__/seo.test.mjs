import { describe, it } from "node:test";
import assert from "node:assert/strict";

import {
  HOME_TITLE,
  LEGAL_UPDATED,
  SHARE_IMAGE,
  SITEMAP_PAGES,
  formatDate,
  homeStructuredData,
  pageMetadata,
  siteVerification,
  toJsonLd,
} from "../seo.js";
import { SITE } from "../site.js";

describe("pageMetadata", () => {
  it("gives a page its own canonical link and link previews", () => {
    const meta = pageMetadata({ path: "/privacy", title: "Privacy policy", description: "What we store." });
    assert.equal(meta.title, "Privacy policy");
    assert.equal(meta.description, "What we store.");
    assert.deepEqual(meta.alternates, { canonical: "/privacy" });
    assert.equal(meta.openGraph.url, "/privacy");
    assert.equal(meta.openGraph.title, `Privacy policy · ${SITE.name}`);
    assert.equal(meta.openGraph.siteName, SITE.name);
    assert.equal(meta.twitter.title, `Privacy policy · ${SITE.name}`);
    assert.equal(meta.twitter.card, "summary_large_image");
  });

  it("keeps the preview image, which a page's own openGraph would otherwise drop", () => {
    const meta = pageMetadata({ path: "/terms", title: "Terms of use" });
    assert.deepEqual(meta.openGraph.images, [SHARE_IMAGE]);
    assert.deepEqual(meta.twitter.images, [SHARE_IMAGE]);
    assert.equal(SHARE_IMAGE.url, "/opengraph-image");
  });

  it("keeps the layout's default title for the home page", () => {
    const meta = pageMetadata({ path: "/" });
    assert.equal("title" in meta, false);
    assert.equal(meta.openGraph.title, HOME_TITLE);
    assert.equal(meta.description, SITE.description);
  });
});

describe("search snippets", () => {
  it("fit in a search result", () => {
    assert.ok(HOME_TITLE.length <= 60, `title is ${HOME_TITLE.length} characters`);
    assert.ok(SITE.description.length <= 155, `description is ${SITE.description.length} characters`);
  });
});

describe("sitemap and legal dates", () => {
  it("lists only public pages with content", () => {
    const paths = SITEMAP_PAGES.map(({ path }) => path);
    assert.deepEqual(paths, ["", "/privacy", "/terms"]);
  });

  it("uses valid dates and formats them for the page", () => {
    for (const date of Object.values(LEGAL_UPDATED)) assert.match(date, /^\d{4}-\d{2}-\d{2}$/);
    assert.equal(formatDate("2026-11-22"), "22 November 2026");
    assert.equal(formatDate("2026-01-05"), "5 January 2026");
  });
});

describe("siteVerification", () => {
  it("is undefined when no token is set", () => {
    assert.equal(siteVerification({}), undefined);
    assert.equal(siteVerification({ GOOGLE_SITE_VERIFICATION: "  " }), undefined);
  });

  it("passes Google and Bing tokens through", () => {
    assert.deepEqual(siteVerification({ GOOGLE_SITE_VERIFICATION: " abc " }), { google: "abc" });
    assert.deepEqual(siteVerification({ GOOGLE_SITE_VERIFICATION: "abc", BING_SITE_VERIFICATION: "XYZ" }), {
      google: "abc",
      other: { "msvalidate.01": "XYZ" },
    });
  });
});

describe("homeStructuredData", () => {
  const faqs = [{ q: "Is it free?", a: "Yes." }];
  const data = homeStructuredData("https://example.com", faqs);
  const byType = Object.fromEntries(data["@graph"].map((node) => [node["@type"], node]));

  it("describes the site as a free web app by its author", () => {
    assert.equal(data["@context"], "https://schema.org");
    assert.equal(byType.WebSite.url, "https://example.com");
    assert.equal(byType.WebApplication.isAccessibleForFree, true);
    assert.deepEqual(byType.WebApplication.offers, { "@type": "Offer", price: "0", priceCurrency: "INR" });
    assert.equal(byType.WebApplication.author["@id"], byType.Person["@id"]);
    assert.equal(byType.Person.name, SITE.author.name);
  });

  it("keeps the former name as an alternate name, so searches for it still match", () => {
    assert.ok(byType.WebSite.alternateName.includes(SITE.formerName));
    assert.equal(byType.WebApplication.alternateName, SITE.formerName);
  });

  it("includes the FAQ as questions and answers", () => {
    assert.deepEqual(byType.FAQPage.mainEntity, [{ "@type": "Question", name: "Is it free?", acceptedAnswer: { "@type": "Answer", text: "Yes." } }]);
  });

  it("leaves the FAQ out when there is none", () => {
    assert.equal(
      homeStructuredData("https://example.com")["@graph"].some((node) => node["@type"] === "FAQPage"),
      false
    );
  });
});

describe("toJsonLd", () => {
  it("can't close its script tag", () => {
    const json = toJsonLd({ text: "</script><script>alert(1)</script>" });
    assert.equal(json.includes("<"), false);
    assert.deepEqual(JSON.parse(json), { text: "</script><script>alert(1)</script>" });
  });
});
