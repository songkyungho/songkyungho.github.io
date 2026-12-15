import type { Metadata } from "next";
import { BOOK_PATH, book, chapterHeading, entries, groups } from "./book";

export const metadata: Metadata = {
  title: `${book.cover.title}: ${book.cover.subtitle} | 송경호`,
  description: "『국제 AI 안전 보고서』를 함께 읽는 교양서. 웹에서 무료로 읽는 판.",
  alternates: { canonical: BOOK_PATH },
};

export default function BookHome() {
  const first = entries[0].section.slug;
  return (
    <main className="book-home">
      <section className="book-cover">
        <p className="book-kicker">{book.cover.kicker}</p>
        <h1>{book.cover.title}</h1>
        <p className="book-subtitle">{book.cover.subtitle}</p>
        <p className="book-author">{book.cover.author} <span>{book.cover.affiliation}</span></p>
        <div className="book-actions">
          <a className="book-button" href={`${BOOK_PATH}/${first}`}>읽기 시작</a>
          <a href="#contents">차례 보기</a>
        </div>
        <p className="book-edition">웹에서 무료로 읽는 판 · 2026년 10월까지의 사실을 기준으로 함</p>
      </section>

      <section className="book-about">
        <div>
          <h2>이 책에 대하여</h2>
          <p>
            AI가 정말로 인류를 멸망시킬까. 이 책은 그 물음에 답하기 전에 알아야 할 것들을, 30여 개 나라의 전문가 100여 명이
            함께 쓴 『국제 AI 안전 보고서』를 따라 읽는다. AI가 지금 무엇을 할 수 있는지, 어떤 위험이 드러나고 있는지,
            그 위험을 줄일 기술과 제도는 무엇인지, 그리고 그 선을 누가 긋는지를 차례로 묻는다.
          </p>
        </div>
        <div>
          <h2>저자</h2>
          <p>{book.bio}</p>
        </div>
      </section>

      <section className="book-contents" id="contents">
        <h2>차례</h2>
        {groups.map((group, gi) => (
          <div className="book-part" key={gi}>
            {group.label && <p className="book-part-label">{group.label} <strong>{group.title}</strong></p>}
            <div className="book-cards">
              {group.chapters.map((chapter) => (
                <a className="book-card" key={chapter.slug} href={`${BOOK_PATH}/${chapter.sections[0].slug}`}>
                  <span className="book-card-label">{chapter.label}</span>
                  <span className="book-card-title">{chapter.label === chapter.title ? "" : chapter.title}</span>
                  {chapter.sections.length > 1 && (
                    <ul>
                      {chapter.sections.map((s) => <li key={s.slug}><span>{s.num}</span> {s.title}</li>)}
                    </ul>
                  )}
                  <span className="sr-only">{chapterHeading(chapter)} 읽기</span>
                </a>
              ))}
            </div>
          </div>
        ))}
        <div className="book-part">
          <div className="book-cards book-cards-small">
            <a className="book-card" href={`${BOOK_PATH}/timeline`}><span className="book-card-label">연표</span><span className="book-card-title">{book.timelineTitle}</span></a>
            <a className="book-card" href={`${BOOK_PATH}/references`}><span className="book-card-label">권말</span><span className="book-card-title">참고문헌</span></a>
          </div>
        </div>
      </section>

      <section className="book-notes">
        <h2>일러두기</h2>
        <ol>{book.notes.map((n, i) => <li key={i}>{n}</li>)}</ol>
      </section>
    </main>
  );
}
