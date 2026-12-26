// Renders structured data as a plain <script> so it is part of the server
// HTML. (next/script injects inline scripts after hydration, which crawlers
// reading raw HTML never see.) "<" is escaped so content cannot close the tag.
export function JsonLd({ data }) {
  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{
        __html: JSON.stringify(data).replace(/</g, '\\u003c'),
      }}
    />
  );
}
