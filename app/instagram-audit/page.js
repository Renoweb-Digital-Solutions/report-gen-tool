import FeatureClient from '../components/features/FeatureClient';
import { Navbar } from '../components/layout/Navbar';
import { Footer } from '../components/layout/Footer';
import { FEATURES } from '../data/features';
import { pageMetadata } from '../lib/seo';

const data = FEATURES['instagram-audit'];

export const metadata = pageMetadata({
  title: data.seo.metaTitle,
  description: data.seo.metaDescription,
  path: data.seo.url,
  keywords: [data.seo.primaryKeyword, 'Instagram audit tool', 'Instagram engagement audit'],
});

export default function InstagramAuditPage() {
  return (
    <>
      <Navbar />
      <FeatureClient initialSlug="instagram-audit" />
      <Footer />
    </>
  );
}
