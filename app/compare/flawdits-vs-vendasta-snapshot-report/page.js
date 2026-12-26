import SolutionClient from '../../components/solutions/SolutionClient';
import { Navbar } from '../../components/layout/Navbar';
import { Footer } from '../../components/layout/Footer';
import { SOLUTIONS } from '../../data/solutions';
import { pageMetadata } from '../../lib/seo';

const data = SOLUTIONS['flawdits-vs-vendasta-snapshot-report'];

export const metadata = pageMetadata({
  title: data.seo.metaTitle,
  description: data.seo.metaDescription,
  path: data.seo.url,
  keywords: [data.seo.primaryKeyword, 'Flawdits vs Vendasta Snapshot Report', 'Vendasta Snapshot Report alternative'],
});

export default function VendastaComparisonPage() {
  return (
    <>
      <Navbar />
      <SolutionClient initialSlug="flawdits-vs-vendasta-snapshot-report" />
      <Footer />
    </>
  );
}
