import SolutionClient from '../components/solutions/SolutionClient';
import { Navbar } from '../components/layout/Navbar';
import { Footer } from '../components/layout/Footer';
import { SOLUTIONS } from '../data/solutions';
import { pageMetadata } from '../lib/seo';

const data = SOLUTIONS['for-agencies'];

export const metadata = pageMetadata({
  title: data.seo.metaTitle,
  description: data.seo.metaDescription,
  path: data.seo.url,
  keywords: [data.seo.primaryKeyword, 'white label digital audit tool for agencies', 'agency client reporting tool'],
});

export default function ForAgenciesPage() {
  return (
    <>
      <Navbar />
      <SolutionClient initialSlug="for-agencies" />
      <Footer />
    </>
  );
}
