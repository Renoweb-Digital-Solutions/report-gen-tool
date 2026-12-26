// ============================================================================
// SEARCH METADATA HELPERS
// Single source for the canonical host and the per-page metadata shape. The
// apex host is canonical; next.config.mjs permanently redirects www to it.
// Keep SITE_URL, the redirect, robots.js and sitemap.js aligned.
// ============================================================================

export const SITE_URL = "https://flawdits.com";
export const SITE_NAME = "Flawdits";

export const DEFAULT_TITLE = "Digital Presence Audit Tool for Agencies | Flawdits";
export const DEFAULT_DESCRIPTION =
  "Audit a brand's website, Google Business Profile, Instagram, LinkedIn and AI search visibility in one white-label PDF report. Start free, no card needed.";

// Shared preview image until a dedicated 1200x630 social card exists.
export const DEFAULT_OG_IMAGE = {
  url: "/flawdits_logo.png",
  width: 1000,
  height: 1000,
  alt: "Flawdits",
};

/** Turn an absolute flawdits.com URL or a path into a site-relative path. */
export function toPath(urlOrPath) {
  if (!urlOrPath) return "/";
  return urlOrPath.startsWith("http")
    ? new URL(urlOrPath).pathname || "/"
    : urlOrPath;
}

/**
 * Build complete page metadata: an exact title (pages already carry their own
 * "| Flawdits" suffix, so the root template is bypassed), description,
 * self-referencing canonical and matching Open Graph / Twitter tags. Child
 * openGraph objects replace the parent's, so every shared field is repeated.
 */
export function pageMetadata({ title, description, path, keywords }) {
  const canonical = toPath(path);
  return {
    title: { absolute: title },
    description,
    ...(keywords ? { keywords } : {}),
    alternates: { canonical },
    openGraph: {
      title,
      description,
      url: canonical,
      siteName: SITE_NAME,
      type: "website",
      locale: "en_US",
      images: [DEFAULT_OG_IMAGE],
    },
    twitter: {
      card: "summary",
      title,
      description,
      images: [DEFAULT_OG_IMAGE.url],
    },
  };
}
