import { SITE_URL } from "./lib/seo";

// Public marketing pages are crawlable; the signed-in app, admin console and
// auth callbacks are not. Keep in step with app/sitemap.js.
export default function robots() {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: ["/dashboard", "/admin", "/auth/", "/api/"],
    },
    sitemap: `${SITE_URL}/sitemap.xml`,
    host: SITE_URL,
  };
}
