import LandingClient from './components/home/LandingClient';
import { DEFAULT_DESCRIPTION, DEFAULT_TITLE, pageMetadata } from './lib/seo';

// Server entry so the homepage can export its own metadata; the interactive
// landing experience stays a client component.
export const metadata = pageMetadata({
  title: DEFAULT_TITLE,
  description: DEFAULT_DESCRIPTION,
  path: '/',
  keywords: ['digital presence audit tool', 'white label audit report', 'website and social media audit tool'],
});

export default function LandingPage() {
  return <LandingClient />;
}
