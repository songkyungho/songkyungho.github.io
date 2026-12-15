import { BOOK_PATH, entries } from "../book";

// 2026-12-15 이전 주소(/book/1-1 등)를 새 주소(/book/ai-safety/1-1)로 넘긴다. 정적 사이트라 meta refresh를 쓴다.
type Params = { slug: string };

export function generateStaticParams(): Params[] {
  return [...entries.map((e) => ({ slug: e.section.slug })), { slug: "timeline" }, { slug: "references" }];
}

export const metadata = { robots: { index: false } };

export default async function OldBookPath({ params }: { params: Promise<Params> }) {
  const { slug } = await params;
  const to = `${BOOK_PATH}/${slug}`;
  return (
    <main className="book-shelf">
      <meta httpEquiv="refresh" content={`0; url=${to}`} />
      <link rel="canonical" href={to} />
      <p>주소가 바뀌었습니다. <a href={to}>{to}</a>로 이동합니다.</p>
    </main>
  );
}
