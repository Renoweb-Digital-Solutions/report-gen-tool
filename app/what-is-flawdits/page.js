import FeatureClient from '../components/features/FeatureClient';
import { Navbar } from '../components/layout/Navbar';
import { Footer } from '../components/layout/Footer';
import { FEATURES } from '../data/features';
import { pageMetadata } from '../lib/seo';

const data = FEATURES['what-is-flawdits'];

export const metadata = pageMetadata({
  title: data.seo.metaTitle,
  description: data.seo.metaDescription,
  path: data.seo.url,
  keywords: [data.seo.primaryKeyword, 'digital presence audit', 'digital marketing audit tool'],
});

export default function WhatIsFlawditsPage() {
  return (
    <>
      <Navbar />
      <FeatureClient initialSlug="what-is-flawdits" />
      <Footer />
    </>
  );
}
