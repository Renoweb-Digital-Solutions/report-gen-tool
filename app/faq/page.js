import FaqClient from '../components/faq/FaqClient';
import { pageMetadata } from '../lib/seo';

export const metadata = pageMetadata({
  title: 'Flawdits FAQ: Common Questions About Digital Audit Reports',
  description: 'Answers to common questions about how Flawdits generates SEO, social, GMB and brand audit reports, pricing, and white labeling.',
  path: 'https://flawdits.com/faq',
  keywords: ['digital audit tool FAQ', 'how Flawdits works', 'white label audit report questions', 'AI visibility score accuracy'],
});

export default function FaqPage() {
  return <FaqClient />;
}
