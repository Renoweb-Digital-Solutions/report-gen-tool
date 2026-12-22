import FeatureClient from '../components/features/FeatureClient';
import { Navbar } from '../components/layout/Navbar';
import { Footer } from '../components/layout/Footer';
import { FEATURES } from '../data/features';
import { pageMetadata } from '../lib/seo';

const data = FEATURES['why-flawdits'];

export const metadata = pageMetadata({
  title: data.seo.metaTitle,
  description: data.seo.metaDescription,
  path: data.seo.url,
  keywords: [data.seo.primaryKeyword, 'why use a digital audit tool', 'flawdits benefits'],
});

export default function WhyFlawditsPage() {
  return (
    <>
      <Navbar />
      <FeatureClient initialSlug="why-flawdits" />
      <Footer />
    </>
  );
}
