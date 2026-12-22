import FeatureClient from '../components/features/FeatureClient';
import { Navbar } from '../components/layout/Navbar';
import { Footer } from '../components/layout/Footer';
import { FEATURES } from '../data/features';
import { pageMetadata } from '../lib/seo';

const data = FEATURES['linkedin-audit'];

export const metadata = pageMetadata({
  title: data.seo.metaTitle,
  description: data.seo.metaDescription,
  path: data.seo.url,
  keywords: [data.seo.primaryKeyword, 'LinkedIn company page audit tool', 'LinkedIn content audit'],
});

export default function LinkedinAuditPage() {
  return (
    <>
      <Navbar />
      <FeatureClient initialSlug="linkedin-audit" />
      <Footer />
    </>
  );
}
