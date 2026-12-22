import LandingClient from './components/home/LandingClient';
import { JsonLd } from './components/seo/JsonLd';
import {
  DEFAULT_DESCRIPTION,
  DEFAULT_TITLE,
  SITE_NAME,
  SITE_URL,
  pageMetadata,
} from './lib/seo';

// Server entry so the homepage can export its own metadata; the interactive
// landing experience stays a client component.
export const metadata = pageMetadata({
  title: DEFAULT_TITLE,
  description: DEFAULT_DESCRIPTION,
  path: '/',
  keywords: ['digital presence audit tool', 'white label audit report', 'website and social media audit tool'],
});

// ============================================================================
// STRUCTURED DATA
// Organization + SoftwareApplication. Offers/prices are intentionally omitted
// until plan names and prices are confirmed; add `offers` matching /pricing
// exactly at that point. Add social profile URLs to `sameAs` once claimed.
// ============================================================================
const ORGANIZATION = {
  '@context': 'https://schema.org',
  '@type': 'Organization',
  '@id': `${SITE_URL}/#organization`,
  name: SITE_NAME,
  url: SITE_URL,
  logo: `${SITE_URL}/flawdits_logo.png`,
  description: DEFAULT_DESCRIPTION,
  parentOrganization: {
    '@type': 'Organization',
    name: 'Renoweb',
    url: 'https://renowebhq.com',
  },
};

const SOFTWARE_APPLICATION = {
  '@context': 'https://schema.org',
  '@type': 'SoftwareApplication',
  name: SITE_NAME,
  url: SITE_URL,
  applicationCategory: 'BusinessApplication',
  operatingSystem: 'Web',
  description: DEFAULT_DESCRIPTION,
  featureList: [
    'Website SEO audit',
    'Google Business Profile audit',
    'Instagram audit',
    'LinkedIn company page audit',
    'LinkedIn profile audit',
    'Visual brand consistency audit',
    'AI search visibility audit',
    'UI/UX page audit',
    'White-label PDF reports',
  ],
  publisher: { '@id': `${SITE_URL}/#organization` },
};

export default function LandingPage() {
  return (
    <>
      <JsonLd data={ORGANIZATION} />
      <JsonLd data={SOFTWARE_APPLICATION} />
      <LandingClient />
    </>
  );
}
