import FaqClient from '../components/faq/FaqClient';
import { pageMetadata } from '../lib/seo';

export const metadata = pageMetadata({
  title: 'Flawdits FAQ: Reports, Data Sources, Pricing & Support',
  description:
    'Answers on how Flawdits audits work, where the data comes from, accuracy, white-label branding, plan limits, refunds and support.',
  path: 'https://flawdits.com/faq',
  keywords: ['digital audit tool FAQ', 'how Flawdits works', 'white label audit report questions', 'AI visibility score accuracy'],
});

export default function FaqPage() {
  return <FaqClient />;
}
