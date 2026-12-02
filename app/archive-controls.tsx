"use client";

import { useState } from "react";

// 긴 목록은 처음 PAGE_STEP행만 보이고 '더 보기'를 누를 때마다 같은 양이 더 붙는다. 글·발표·미디어 페이지가 같이 쓴다.
// 행은 잘라내지 않고 hidden으로 숨긴다. 정적 HTML에 모든 행과 링크가 남아야 검색 엔진과 tests/rendered-html.test.mjs가 본다.
export const PAGE_STEP = 40;

// resetKey(필터·연도·검색어)가 바뀌면 처음 분량으로 돌아간다. 효과(useEffect) 없이 상태에 키를 함께 둔다.
export function useLoadMore(total: number, resetKey: string, step = PAGE_STEP) {
  const [state, setState] = useState({ key: resetKey, limit: step });
  const limit = state.key === resetKey ? state.limit : step;
  const remaining = Math.max(0, total - limit);
  const more = () => setState({ key: resetKey, limit: limit + step });
  return { limit, remaining, more };
}

export function LoadMore({ remaining, onClick }: { remaining: number; onClick: () => void }) {
  if (remaining <= 0) return null;
  return (
    <div className="load-more">
      <button type="button" onClick={onClick}>더 보기({remaining})</button>
    </div>
  );
}

// 연도 선택. 목록에 있는 연도만 최신순으로 보이고, 괄호 안은 그 해의 수.
export function YearSelect({ items, value, onChange, label }: { items: { year: string | null }[]; value: string; onChange: (year: string) => void; label: string }) {
  const counts = new Map<string, number>();
  for (const item of items) if (item.year) counts.set(item.year, (counts.get(item.year) ?? 0) + 1);
  const years = [...counts.keys()].sort().reverse();
  return (
    <label className="archive-year-select">
      <span className="sr-only">{label}</span>
      <select value={value} onChange={(event) => onChange(event.target.value)}>
        <option value="">전체 연도</option>
        {years.map((year) => <option key={year} value={year}>{year} ({counts.get(year)})</option>)}
      </select>
    </label>
  );
}
