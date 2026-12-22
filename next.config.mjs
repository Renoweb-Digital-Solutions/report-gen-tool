/** @type {import('next').NextConfig} */
const nextConfig = {
  // ========================================================================
  // DEVELOPMENT-ONLY BACKEND STATUS DISPLAY
  // ApiHealthBadge is a client component, so private MODE cannot be read there.
  // Publish only this derived, nonsecret build-time boolean. Explicit DEV opts
  // in; PROD, missing and unknown modes hide the badge and its polling requests.
  // Rebuild/redeploy after changing MODE because this flag is bundled by Next.
  // ========================================================================
  env: {
    NEXT_PUBLIC_SHOW_API_HEALTH: String(
      (process.env.MODE || "").trim().toLowerCase() === "dev",
    ),
  },

  // ========================================================================
  // CANONICAL HOST AND DUPLICATE URLS (SEO)
  // flawdits.com (apex) is canonical; see app/lib/seo.js SITE_URL. Vercel's
  // domain settings must not redirect apex -> www, or the two loop.
  // permanent: true sends 308, which search engines treat like a 301.
  // ========================================================================
  async redirects() {
    return [
      {
        source: "/:path*",
        has: [{ type: "host", value: "www.flawdits.com" }],
        destination: "https://flawdits.com/:path*",
        permanent: true,
      },
      { source: "/index", destination: "/", permanent: true },
      // Old homepage/nav link target; the module lives at /linkedin-audit.
      {
        source: "/linkedin-company-audit",
        destination: "/linkedin-audit",
        permanent: true,
      },
    ];
  },
};

export default nextConfig;
