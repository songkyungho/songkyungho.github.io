import { BOOK_PATH, chapterHeading, groups } from "./book";

// 왼쪽 차례. 지금 읽는 장만 절까지 펼친다.
export function BookToc({ current }: { current?: string }) {
  return (
    <nav className="book-toc" aria-label="차례">
      <a className="book-toc-shelf" href="/book">← 책 목록</a>
      <a className="book-toc-title" href={BOOK_PATH}>AI 안전</a>
      {groups.map((group, gi) => (
        <div className="book-toc-group" key={gi}>
          {group.label && <p className="book-toc-part">{group.label} {group.title}</p>}
          <ul>
            {group.chapters.map((chapter) => {
              const open = chapter.sections.some((s) => s.slug === current);
              const first = chapter.sections[0];
              return (
                <li key={chapter.slug} className={open ? "is-open" : undefined}>
                  <a href={`${BOOK_PATH}/${first.slug}`} aria-current={chapter.sections.length === 1 && open ? "page" : undefined}>
                    {chapterHeading(chapter)}
                  </a>
                  {open && chapter.sections.length > 1 && (
                    <ul>
                      {chapter.sections.map((s) => (
                        <li key={s.slug}>
                          <a href={`${BOOK_PATH}/${s.slug}`} aria-current={s.slug === current ? "page" : undefined}>
                            <span>{s.num}</span> {s.title}
                          </a>
                        </li>
                      ))}
                    </ul>
                  )}
                </li>
              );
            })}
          </ul>
        </div>
      ))}
      <div className="book-toc-group">
        <ul>
          <li><a href={`${BOOK_PATH}/timeline`} aria-current={current === "timeline" ? "page" : undefined}>연표</a></li>
          <li><a href={`${BOOK_PATH}/references`} aria-current={current === "references" ? "page" : undefined}>참고문헌</a></li>
        </ul>
      </div>
    </nav>
  );
}

// 모바일: 본문 위에 접었다 펴는 차례
export function BookTocMobile({ current }: { current?: string }) {
  return (
    <details className="book-toc-mobile">
      <summary>차례</summary>
      <BookToc current={current} />
    </details>
  );
}
