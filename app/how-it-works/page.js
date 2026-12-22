import HowItWorksClient from '../components/how-it-works/HowItWorksClient';
import { Navbar } from '../components/layout/Navbar';
import { Footer } from '../components/layout/Footer';
import { pageMetadata } from '../lib/seo';

export const metadata = pageMetadata({
  title: 'How Flawdits Works: Generate an Audit Report in 3 Steps',
  description: 'See how Flawdits turns a website URL, Instagram handle or LinkedIn page into a downloadable, client-ready audit report in minutes.',
  path: 'https://flawdits.com/how-it-works',
  keywords: ['how digital audit reports are generated', 'agency client audit workflow', 'automated digital audit process'],
});

export default function HowItWorksPage() {
  return (
    <>
      <Navbar />
      <HowItWorksClient />
      <Footer />
    </>
  );
}
