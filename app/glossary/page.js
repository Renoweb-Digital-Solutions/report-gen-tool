/**
 * Public /glossary route, mounted by the Next.js App Router inside RootLayout.
 * Owns page metadata only; the browser-local reading experience and static PDF
 * content live in GlossaryClient and app/data/glossary.js. No backend is used.
 */
import GlossaryClient from "../components/glossary/GlossaryClient";
import { pageMetadata } from "../lib/seo";

// ============================================================================
// SEARCH AND SHARING METADATA
// Keep the canonical URL aligned with the public navigation destination.
// ============================================================================
export const metadata = pageMetadata({
  title: "SEO, Social & AI Visibility Glossary | Flawdits",
  description:
    "Plain-English definitions of the SEO, AI visibility, social media, local search and UX terms you will see in a digital presence audit report.",
  path: "https://flawdits.com/glossary",
});

/** Render the glossary under the existing app providers and shared site chrome. */
export default function GlossaryPage() {
  return <GlossaryClient />;
}
