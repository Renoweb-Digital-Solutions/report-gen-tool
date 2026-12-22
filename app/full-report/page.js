import FeatureClient from '../components/features/FeatureClient';
import { Navbar } from '../components/layout/Navbar';
import { Footer } from '../components/layout/Footer';
import { FEATURES } from '../data/features';
import { pageMetadata } from '../lib/seo';

const data = FEATURES['full-report'];

export const metadata = pageMetadata({
  title: data.seo.metaTitle,
  description: data.seo.metaDescription,
  path: data.seo.url,
  keywords: [data.seo.primaryKeyword, 'complete digital presence report', 'all in one audit report'],
});

export default function FullReportPage() {
  return (
    <>
      <Navbar />
      <FeatureClient initialSlug="full-report" />
      <Footer />
    </>
  );
}
