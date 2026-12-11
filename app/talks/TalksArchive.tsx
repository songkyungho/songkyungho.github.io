"use client";

import { useMemo, useState } from "react";
import talks from "../data/talks-archive.json";
import { LoadMore, YearSelect, useLoadMore } from "../archive-controls";

const filters = ["전체", "학술발표", "발표", "특강", "토론", "사회", "좌담", "포스터"];

const counts: Record<string, number> = Object.fromEntries(
  filters.map((item) => [item, item === "전체" ? talks.length : talks.filter((t) => t.kind === item).length])
);

function formatDate(item: { year: string; month: number | null; day: number | null; month2?: number; day2?: number }) {
  if (!item.month || !item.day) return item.month ? `${item.year}.${String(item.month).padStart(2, "0")}` : item.year;
  const primary = `${item.year}.${String(item.month).padStart(2, "0")}.${String(item.day).padStart(2, "0")}`;
  if (!item.month2 || !item.day2) return primary;
  const second = item.month2 === item.month
    ? String(item.day2).padStart(2, "0")
    : `${String(item.month2).padStart(2, "0")}.${String(item.day2).padStart(2, "0")}`;
  return `${primary}, ${second}`;
}

export default function TalksArchive() {
  const [filter, setFilter] = useState("전체");
  const [query, setQuery] = useState("");
  const [year, setYear] = useState("");
  const matched = useMemo(() => talks.filter((item) => {
    const typeMatch = filter === "전체" || item.kind === filter;
    const yearMatch = !year || item.year === year;
    const haystack = [item.text, item.title, item.venue, item.authors].filter(Boolean).join(" ").toLowerCase();
    const queryMatch = haystack.includes(query.trim().toLowerCase());
    return typeMatch && yearMatch && queryMatch;
  }), [filter, year, query]);
  const { limit, remaining, more } = useLoadMore(matched.length, `${filter}|${year}|${query}`);

  return (
    <section className="archive-block">
      <div className="archive-tools">
        <div className="filter-row" aria-label="발표 유형 필터">{filters.map((item) => <button className={filter === item ? "active" : ""} onClick={() => setFilter(item)} key={item}>{item}({counts[item]})</button>)}</div>
        <div className="archive-side">
          <YearSelect items={talks} value={year} onChange={setYear} label="연도 선택" />
          <label className="archive-search"><span className="sr-only">발표 검색</span><input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="제목, 학회, 기관 검색" /></label>
        </div>
      </div>
      <div className="talks-list">
        {matched.map((item, index) => (
          <article className="talk-row" hidden={index >= limit} key={item.slug}>
            <time>{formatDate(item)}</time>
            <div>
              <span className="type-chip">{item.kind}{item.region ? ` · ${item.region}` : ""}</span>
              <h2>{item.authors ? `${item.authors}, ` : ""}{item.title ? (item.title === "(제목)" || item.rawTitle ? item.title : `“${item.title}”`) : item.venue}{item.titleSuffix ? ` (${item.titleSuffix})` : ""}</h2>
              {item.title && item.venue && <p className="venue">{item.venue}</p>}
              {item.link && <p className="talk-link"><a href={item.link}>토론문 읽기 →</a></p>}
            </div>
          </article>
        ))}
      </div>
      <LoadMore remaining={remaining} onClick={more} />
    </section>
  );
}
