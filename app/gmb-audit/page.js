import FeatureClient from '../components/features/FeatureClient';
import { Navbar } from '../components/layout/Navbar';
import { Footer } from '../components/layout/Footer';
import { FEATURES } from '../data/features';
import { pageMetadata } from '../lib/seo';

const data = FEATURES['gmb-audit'];

export const metadata = pageMetadata({
  title: data.seo.metaTitle,
  description: data.seo.metaDescription,
  path: data.seo.url,
  keywords: [data.seo.primaryKeyword, 'Google Business Profile audit tool', 'local SEO audit report'],
});

export default function GmbAuditPage() {
  return (
    <>
      <Navbar />
      <FeatureClient initialSlug="gmb-audit" />
      <Footer />
    </>
  );
}
