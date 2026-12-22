import AboutClient from '../components/about/AboutClient';
import { pageMetadata } from '../lib/seo';

export const metadata = pageMetadata({
  title: 'About Flawdits | A Renoweb Digital Presence Report Suite',
  description: 'Flawdits is built by Renoweb to help agencies and businesses audit their complete digital presence SEO, social, local and brand in one place.',
  path: 'https://flawdits.com/about',
  keywords: ['about Flawdits digital audit platform', 'Renoweb digital presence report suite', 'agency digital marketing audit software'],
});

export default function AboutPage() {
  return <AboutClient />;
}
