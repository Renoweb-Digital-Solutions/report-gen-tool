import PricingClient from '../components/pricing/PricingClient';
import { pageMetadata } from '../lib/seo';

export const metadata = pageMetadata({
  title: 'Flawdits Pricing: Digital Audit Report Plans for Agencies',
  description: 'Compare Flawdits pricing plans for free, freelancer and agency-level digital presence audit reports no credit card required to start.',
  path: 'https://flawdits.com/pricing',
  keywords: ['digital audit tool pricing', 'white label audit tool pricing', 'SEO social brand audit pricing', 'Vendasta Snapshot alternative pricing'],
});

export default function PricingPage() {
  return <PricingClient />;
}
