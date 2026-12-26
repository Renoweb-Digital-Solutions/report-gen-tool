import { notFound } from 'next/navigation';
import CompareClient from '../../components/compare/CompareClient';
import { Navbar } from '../../components/layout/Navbar';
import { Footer } from '../../components/layout/Footer';
import { COMPARISONS } from '../../data/comparisons';
import { pageMetadata } from '../../lib/seo';

export async function generateStaticParams() {
  return Object.keys(COMPARISONS).map((slug) => ({
    slug,
  }));
}

export async function generateMetadata({ params }) {
  const { slug } = await params;
  const data = COMPARISONS[slug];

  if (!data) {
    return {
      title: { absolute: 'Comparison Not Found | Flawdits' },
      robots: { index: false },
    };
  }

  return pageMetadata({
    title: data.seo.metaTitle,
    description: data.seo.metaDescription,
    path: data.seo.url,
    keywords: [data.seo.primaryKeyword, 'digital audit tool comparison', 'agency audit software'],
  });
}

export default async function DynamicComparePage({ params }) {
  const { slug } = await params;
  const data = COMPARISONS[slug];

  if (!data) {
    notFound();
  }

  return (
    <>
      <Navbar />
      <CompareClient initialSlug={slug} />
      <Footer />
    </>
  );
}
