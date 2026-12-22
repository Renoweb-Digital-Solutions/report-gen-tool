import SolutionClient from '../components/solutions/SolutionClient';
import { Navbar } from '../components/layout/Navbar';
import { Footer } from '../components/layout/Footer';
import { SOLUTIONS } from '../data/solutions';
import { pageMetadata } from '../lib/seo';

const data = SOLUTIONS['free-website-audit'];

export const metadata = pageMetadata({
  title: data.seo.metaTitle,
  description: data.seo.metaDescription,
  path: data.seo.url,
  keywords: [data.seo.primaryKeyword, 'free website audit tool', 'instant SEO health score'],
});

export default function FreeWebsiteAuditPage() {
  return (
    <>
      <Navbar />
      <SolutionClient initialSlug="free-website-audit" />
      <Footer />
    </>
  );
}
