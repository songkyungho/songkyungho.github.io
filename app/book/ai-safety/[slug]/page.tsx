import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { BOOK_PATH, book, entries, findEntry, sectionHeading } from "../../book";
import { Blocks } from "../../Blocks";
import { BookToc, BookTocMobile } from "../../BookToc";

type Params = { slug: string };

export function generateStaticParams(): Params[] {
  return [...entries.map((e) => ({ slug: e.section.slug })), { slug: "timeline" }, { slug: "references" }];
}

export async function generateMetadata({ params }: { params: Promise<Params> }): Promise<Metadata> {
  const { slug } = await params;
  if (slug === "timeline") return { title: `연표 | ${book.cover.title}` };
  if (slug === "references") return { title: `참고문헌 | ${book.cover.title}` };
  const e = findEntry(slug);
  return e ? { title: `${sectionHeading(e)} | ${book.cover.title}`, alternates: { canonical: `${BOOK_PATH}/${slug}` } } : {};
}

function Shell({ current, children }: { current: string; children: React.ReactNode }) {
  return (
    <main className="book-reader">
      <aside className="book-rail"><BookToc current={current} /></aside>
      <article className="book-article">
        <BookTocMobile current={current} />
        {children}
      </article>
    </main>
  );
}

export default async function BookSection({ params }: { params: Promise<Params> }) {
  const { slug } = await params;

  if (slug === "timeline") {
    return (
      <Shell current="timeline">
        <header className="book-head"><p className="book-crumb">연표</p><h1>{book.timelineTitle}</h1></header>
        <ol className="book-timeline">
          {book.timeline.map((r, i) => (
            <li key={i}><time>{r.when}</time><span>{r.what}</span><em>{r.where}</em></li>
          ))}
        </ol>
      </Shell>
    );
  }

  if (slug === "references") {
    return (
      <Shell current="references">
        <header className="book-head"><p className="book-crumb">권말</p><h1>참고문헌</h1></header>
        {book.bibliography.map((g) => (
          <section className="book-bib" key={g.heading}>
            <h2>{g.heading}</h2>
            <ul>{g.items.map((it) => <li key={it.id} id={it.id}><Linked text={it.text} /></li>)}</ul>
          </section>
        ))}
      </Shell>
    );
  }

  const e = findEntry(slug);
  if (!e) notFound();
  const crumb = [e.group.label && `${e.group.label} ${e.group.title}`, e.section.num && `${e.chapter.label} ${e.chapter.title}`].filter(Boolean).join(" · ");

  return (
    <Shell current={slug}>
      <header className="book-head">
        {crumb && <p className="book-crumb">{crumb}</p>}
        <h1>{e.section.num && <span>{e.section.num}</span>}{e.section.num ? e.section.title : `${e.chapter.label} ${e.chapter.title}`}</h1>
        {e.section.summary && <p className="book-summary">{e.section.summary}</p>}
      </header>
      <div className="book-body"><Blocks blocks={e.section.blocks} /></div>
      <nav className="book-pager" aria-label="앞뒤 절">
        {e.prev ? <a href={`${BOOK_PATH}/${e.prev.section.slug}`}><small>이전</small>{sectionHeading(e.prev)}</a> : <span />}
        {e.next ? <a className="next" href={`${BOOK_PATH}/${e.next.section.slug}`}><small>다음</small>{sectionHeading(e.next)}</a> : <a className="next" href={`${BOOK_PATH}/timeline`}><small>다음</small>연표</a>}
      </nav>
    </Shell>
  );
}

// 참고문헌 항목 안의 URL을 링크로
function Linked({ text }: { text: string }) {
  const parts = text.split(/(https?:\/\/[^\s;)]+)/g);
  return <>{parts.map((p, i) => (p.startsWith("http") ? <a key={i} href={p} target="_blank" rel="noopener noreferrer">{p.replace(/^https?:\/\/(www\.)?/, "").slice(0, 48)}{p.length > 56 ? "…" : ""}</a> : p))}</>;
}
