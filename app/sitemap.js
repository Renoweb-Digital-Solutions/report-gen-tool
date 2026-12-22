import { COMPARISONS } from "./data/comparisons";
import { SITE_URL } from "./lib/seo";

// ============================================================================
// XML SITEMAP
// Every public, indexable marketing page on the canonical host. Dashboard,
// admin and auth routes are excluded (see app/robots.js). /blogs and /press
// are left out while they only show empty states; add them once they have
// published entries. Add new public routes here when they ship.
// ============================================================================
const STATIC_PAGES = [
  { path: "/", priority: 1, changeFrequency: "weekly" },
  // Audit modules
  { path: "/full-report", priority: 0.9 },
  { path: "/website-anatomy", priority: 0.9 },
  { path: "/gmb-audit", priority: 0.9 },
  { path: "/instagram-audit", priority: 0.9 },
  { path: "/linkedin-audit", priority: 0.9 },
  { path: "/linkedin-personal-audit", priority: 0.9 },
  { path: "/visual-brand-match", priority: 0.9 },
  { path: "/ai-visibility-audit", priority: 0.9 },
  { path: "/ui-ux-audit", priority: 0.9 },
  // Solutions
  { path: "/free-website-audit", priority: 0.9 },
  { path: "/for-agencies", priority: 0.8 },
  { path: "/for-freelancers-consultants", priority: 0.8 },
  { path: "/pricing", priority: 0.8 },
  { path: "/how-it-works", priority: 0.7 },
  // Company and resources
  { path: "/what-is-flawdits", priority: 0.6 },
  { path: "/why-flawdits", priority: 0.6 },
  { path: "/about", priority: 0.6 },
  { path: "/faq", priority: 0.6 },
  { path: "/glossary", priority: 0.6 },
  { path: "/contact", priority: 0.5 },
  // Comparisons. /compare itself is omitted: it currently renders the
  // LeadsGorilla comparison and canonicalises to that page. Add it here once
  // it becomes a real hub with a self-referencing canonical.
  { path: "/compare/flawdits-vs-vendasta-snapshot-report", priority: 0.6 },
];

export default function sitemap() {
  const comparePages = Object.keys(COMPARISONS).map((slug) => ({
    path: `/compare/${slug}`,
    priority: 0.6,
  }));

  return [...STATIC_PAGES, ...comparePages].map(
    ({ path, priority, changeFrequency = "monthly" }) => ({
      url: path === "/" ? SITE_URL : `${SITE_URL}${path}`,
      changeFrequency,
      priority,
    }),
  );
}
