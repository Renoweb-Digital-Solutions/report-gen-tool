import FeatureClient from '../components/features/FeatureClient';
import { Navbar } from '../components/layout/Navbar';
import { Footer } from '../components/layout/Footer';
import { FEATURES } from '../data/features';
import { pageMetadata } from '../lib/seo';

const data = FEATURES['ai-visibility-audit'];

export const metadata = pageMetadata({
  title: data.seo.metaTitle,
  description: data.seo.metaDescription,
  path: data.seo.url,
  keywords: [data.seo.primaryKeyword, 'AI visibility audit tool', 'ChatGPT brand search visibility'],
});

export default function AiVisibilityAuditPage() {
  return (
    <>
      <Navbar />
      <FeatureClient initialSlug="ai-visibility-audit" />
      <Footer />
    </>
  );
}
