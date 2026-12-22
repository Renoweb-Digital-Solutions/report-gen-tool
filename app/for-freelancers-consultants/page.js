import SolutionClient from '../components/solutions/SolutionClient';
import { Navbar } from '../components/layout/Navbar';
import { Footer } from '../components/layout/Footer';
import { SOLUTIONS } from '../data/solutions';
import { pageMetadata } from '../lib/seo';

const data = SOLUTIONS['for-freelancers-consultants'];

export const metadata = pageMetadata({
  title: data.seo.metaTitle,
  description: data.seo.metaDescription,
  path: data.seo.url,
  keywords: [data.seo.primaryKeyword, 'digital audit tool for freelancers', 'solo marketing consultant audit tool'],
});

export default function ForFreelancersConsultantsPage() {
  return (
    <>
      <Navbar />
      <SolutionClient initialSlug="for-freelancers-consultants" />
      <Footer />
    </>
  );
}
