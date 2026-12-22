import localFont from "next/font/local";
import "./globals.css";
import { AnalyticsProvider } from "./components/AnalyticsProvider";
import CookieBanner from "./components/CookieBanner";
import { ThemeProvider } from "./context/ThemeContext";
import PublicChat from "./components/public-chat/PublicChat";
import {
  DEFAULT_DESCRIPTION,
  DEFAULT_OG_IMAGE,
  DEFAULT_TITLE,
  SITE_NAME,
  SITE_URL,
} from "./lib/seo";

// ============================================================================
// SITE FONTS (COMMITTED FILES, NO BUILD-TIME DOWNLOAD)
// DM Sans (body) and Oswald (display) are loaded with next/font/local from the
// .woff2 files in app/fonts/ instead of next/font/google.
//
// WHY: next/font/google downloads the font CSS from Google during every build.
// Google sometimes answers with extensionless "/l/font?kit=...&..." URLs, which
// Next.js 16.2.x under Turbopack cannot parse ("next/font/google queries have
// exactly one entry"), so Vercel builds failed at random on unchanged code
// (vercel/next.js#99114). Committed files make builds deterministic and remove
// the network dependency. Do not switch back to next/font/google unless Next.js
// is upgraded to a release containing that fix.
//
// FILES: each file is Google's own "latin" subset of the variable font (one
// file covers every weight in its range), fetched from fonts.gstatic.com:
// DM Sans v17 normal + italic, Oswald v57. This is the same subset the old
// next/font/google config requested (subsets: ["latin"]). Characters outside
// it (e.g. Polish/Czech letters, the rupee sign) fall back to the next family
// in --font-primary / --font-display in globals.css; the site copy currently
// uses none of them.
//
// INVARIANTS: the CSS variable names must stay "--font-dm-sans" and
// "--font-big-shoulders" (the latter is historical; it now holds Oswald)
// because globals.css and PublicChat.module.css read them. next/font/local
// still self-hosts with hashed URLs, preloads the files and generates a
// size-adjusted Arial fallback, so swapping in has no layout shift change.
// ============================================================================
const dmSans = localFont({
  src: [
    // Weight ranges mirror the weights the site used before (300-700); the
    // variable file interpolates every weight in between.
    { path: "./fonts/DMSans-Latin-Variable.woff2", weight: "300 700", style: "normal" },
    { path: "./fonts/DMSans-Italic-Latin-Variable.woff2", weight: "300 700", style: "italic" },
  ],
  variable: "--font-dm-sans",
  display: "swap",
});

const oswald = localFont({
  src: [{ path: "./fonts/Oswald-Latin-Variable.woff2", weight: "400 700", style: "normal" }],
  variable: "--font-big-shoulders", // Keeping the CSS variable name identical to prevent breaking globals.css
  display: "swap",
});

// ============================================================================
// SITE ICONS
// All routes inherit the supplied Flawdits mark for PNG-capable browsers and
// Apple home-screen bookmarks. app/favicon.ico contains resized copies of this
// same artwork for legacy browser requests; keep it aligned if the logo changes.
// ============================================================================
// SEARCH DEFAULTS: metadataBase resolves relative canonical/OG URLs against
// the canonical apex host. Pages without their own title get the template.
// No canonical here: it would be inherited by every route, including the app.
export const metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: DEFAULT_TITLE,
    template: `%s | ${SITE_NAME}`,
  },
  description: DEFAULT_DESCRIPTION,
  applicationName: SITE_NAME,
  openGraph: {
    title: DEFAULT_TITLE,
    description: DEFAULT_DESCRIPTION,
    siteName: SITE_NAME,
    type: "website",
    locale: "en_US",
    images: [DEFAULT_OG_IMAGE],
  },
  twitter: {
    card: "summary",
    title: DEFAULT_TITLE,
    description: DEFAULT_DESCRIPTION,
    images: [DEFAULT_OG_IMAGE.url],
  },
  icons: {
    icon: { url: "/flawdits_logo.png", type: "image/png", sizes: "1000x1000" },
    apple: { url: "/flawdits_logo.png", sizes: "1000x1000" },
  },
  verification: {
    google: "Q2BUcYgqtAlhXgvX3FrTcZQvIUNqRHzVSo3-UgNl3X8",
  },
};

export default function RootLayout({ children }) {
  return (
    <html
      lang="en"
      className={`${dmSans.variable} ${oswald.variable}`}
      suppressHydrationWarning
    >
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html: `
              (function() {
                try {
                  var saved = localStorage.getItem('flawdits_theme');
                  var theme = saved;
                  if (!theme) {
                    theme = window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
                  }
                  var path = window.location.pathname;
                  var inScope = path.startsWith('/dashboard') || (path.startsWith('/admin') && path !== '/admin/login');
                  if (theme === 'dark' && inScope) {
                    document.documentElement.setAttribute('data-theme', 'dark');
                    document.documentElement.classList.add('dark');
                  } else {
                    document.documentElement.removeAttribute('data-theme');
                    document.documentElement.classList.remove('dark');
                  }
                } catch (e) {}
              })();
            `,
          }}
        />
      </head>
      <body>
        <ThemeProvider>
          <AnalyticsProvider>
            {children}
            <CookieBanner />
            {/* PublicChat checks route and server session before mounting. It
                never coexists with the dashboard's existing support bubble. */}
            <PublicChat />
          </AnalyticsProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
