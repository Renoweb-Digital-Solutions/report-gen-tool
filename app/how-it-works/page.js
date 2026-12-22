import HowItWorksClient from '../components/how-it-works/HowItWorksClient';
import { Navbar } from '../components/layout/Navbar';
import { Footer } from '../components/layout/Footer';
import { pageMetadata } from '../lib/seo';

export const metadata = pageMetadata({
  title: 'How Flawdits Works: Audit Report in 3 Steps | Flawdits',
  description:
    'Pick a module, enter a URL or handle, and download a graded, client-ready PDF in minutes. See each step before you sign up.',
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
