import FeatureClient from '../components/features/FeatureClient';
import { Navbar } from '../components/layout/Navbar';
import { Footer } from '../components/layout/Footer';
import { FEATURES } from '../data/features';
import { pageMetadata } from '../lib/seo';

const data = FEATURES['visual-brand-match'];

export const metadata = pageMetadata({
  title: data.seo.metaTitle,
  description: data.seo.metaDescription,
  path: data.seo.url,
  keywords: [data.seo.primaryKeyword, 'visual brand consistency audit tool', 'brand identity audit'],
});

export default function VisualBrandMatchPage() {
  return (
    <>
      <Navbar />
      <FeatureClient initialSlug="visual-brand-match" />
      <Footer />
    </>
  );
}
