import type { Metadata } from "next";
import { BOOK_COVER, BOOK_PATH, book, chapterHeading, entries, groups } from "../book";

export const metadata: Metadata = {
  title: `${book.cover.title}: ${book.cover.subtitle} | 송경호`,
  description: "『국제 AI 안전 보고서』를 따라 읽는 청소년 교양서 『AI 안전』의 웹판이다. 누구나 무료로 읽을 수 있다.",
  alternates: { canonical: BOOK_PATH },
};

export default function BookHome() {
  const first = entries[0].section.slug;
  return (
    <main className="book-home">
      <p className="book-back"><a href="/book">← 책 목록</a></p>
      <section className="book-cover">
        <img className="book-cover-img" src={BOOK_COVER} alt={`『${book.cover.title}』 표지`} width={600} height={900} />
        <div>
        <p className="book-kicker">{book.cover.kicker}</p>
        <h1>{book.cover.title}</h1>
        <p className="book-subtitle">{book.cover.subtitle}</p>
        <p className="book-author">{book.cover.author} <span>{book.cover.affiliation}</span></p>
        <div className="book-actions">
          <a className="book-button" href={`${BOOK_PATH}/${first}`}>읽기 시작</a>
          <a href="#contents">차례 보기</a>
        </div>
        <p className="book-edition">무료 웹판 · 2026년 10월 기준</p>
        </div>
      </section>

      <section className="book-about">
        <div>
          <h2>이 책에 대하여</h2>
          <p>
            이 책은 청소년들을 위해 쓴 교양서로, 『국제 AI 안전 보고서』를 따라 읽으며 AI 안전을 이해하는 데 필요한 최소한의 지식을 정리한다. 이
            보고서는 30개가 넘는 나라와 국제기구가 지명한 100명 넘는 전문가가 AI를 두고 아는 것과 모르는 것을 정리한
            과학적 종합이다. 1부에서는 지금의 AI가 할 수 있는 일을, 2부에서는 악용과 오작동, 사회의 균열이라는 세 갈래
            위험을 살핀다. 3부에서는 위험을 줄이는 기술과 제도, 사회의 회복력을 다루고, 4부에서는 위험을 정의하고
            감당하고 결정하는 주체가 누구인지를 묻는다.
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
