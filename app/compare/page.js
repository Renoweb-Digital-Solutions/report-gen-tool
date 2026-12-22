import CompareClient from '../components/compare/CompareClient';
import { Navbar } from '../components/layout/Navbar';
import { Footer } from '../components/layout/Footer';
import { COMPARISONS } from '../data/comparisons';
import { pageMetadata } from '../lib/seo';

export const metadata = pageMetadata({
  title: 'Flawdits vs Competitors: Digital Audit Tool Comparisons',
  description: 'Compare Flawdits digital audit report suite against LeadsGorilla, Similarweb, and Semrush. See feature breakdowns, pricing, and report depth.',
  path: 'https://flawdits.com/compare/flawdits-vs-leadsgorilla',
});

export default function CompareHubPage() {
  return (
    <>
      <Navbar />
      <CompareClient initialSlug="flawdits-vs-leadsgorilla" />
      <Footer />
    </>
  );
}
