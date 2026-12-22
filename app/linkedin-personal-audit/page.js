import FeatureClient from '../components/features/FeatureClient';
import { Navbar } from '../components/layout/Navbar';
import { Footer } from '../components/layout/Footer';
import { FEATURES } from '../data/features';
import { pageMetadata } from '../lib/seo';

const data = FEATURES['linkedin-personal-audit'];

export const metadata = pageMetadata({
  title: data.seo.metaTitle,
  description: data.seo.metaDescription,
  path: data.seo.url,
  keywords: [data.seo.primaryKeyword, 'LinkedIn personal audit tool', 'LinkedIn profile audit'],
});

export default function LinkedinPersonalAuditPage() {
  return (
    <>
      <Navbar />
      <FeatureClient initialSlug="linkedin-personal-audit" />
      <Footer />
    </>
  );
}
