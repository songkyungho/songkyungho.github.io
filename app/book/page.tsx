import type { Metadata } from "next";
import { BOOK_COVER, BOOK_PATH, book } from "./book";

export const metadata: Metadata = {
  title: "책 | 송경호",
  description: "송경호가 쓴 책을 웹에서 무료로 읽을 수 있다.",
  alternates: { canonical: "/book" },
};

// 책 목록. 책이 늘면 아래 배열에 더한다.
const shelf = [
  {
    href: BOOK_PATH,
    cover: BOOK_COVER,
    title: book.cover.title,
    subtitle: book.cover.subtitle,
    meta: "청소년 교양서 · 무료 웹판 · 2026년 10월 기준",
    description: "『국제 AI 안전 보고서』를 따라 읽으며 AI 안전을 이해하는 데 필요한 최소한의 지식을 정리했다.",
  },
];

export default function BookShelf() {
  return (
    <main className="book-shelf">
      <header className="book-shelf-head">
        <p className="eyebrow">BOOKS</p>
        <h1>책</h1>
      </header>
      <ul className="book-shelf-list">
        {shelf.map((b) => (
          <li key={b.href}>
            <a href={b.href}>
              <img src={b.cover} alt={`『${b.title}』 표지`} width={600} height={900} />
              <span className="book-shelf-meta">{b.meta}</span>
              <strong>{b.title}</strong>
              <span className="book-shelf-sub">{b.subtitle}</span>
              <span className="book-shelf-desc">{b.description}</span>
            </a>
          </li>
        ))}
      </ul>
    </main>
  );
}
