// 『AI 안전』 웹판 데이터. 2026-12-21부터 app/data/book.json이 정본이다(저자 결정). 본문은 이 파일을 직접 고친다.
// scripts/build_book.py는 옛 정본 hwpx에서 처음 뽑을 때 쓴 도구이고, 다시 돌리면 그 뒤의 교정이 사라진다.
import data from "../data/book.json";

export type Figure = { type: "figure"; src: string; width: number; height: number; label: string; caption: string; sources: string[] };
export type Run = { t: string; ref?: string };
export type Box = { type: "box"; title: string; paragraphs: string[]; runs?: Run[][] };
export type Para = { type: "p" | "lead" | "epigraph" | "sign"; text: string; runs?: Run[] };
export type Block = Figure | Box | Para;
export type Section = { slug: string; num: string; title: string; summary: string; blocks: Block[] };
export type Chapter = { label: string; title: string; slug: string; sections: Section[] };
export type Group = { label: string; title: string; chapters: Chapter[] };

type BookData = {
  cover: { kicker: string; title: string; subtitle: string; author: string; affiliation: string };
  bio: string;
  notes: string[];
  front: Group[];
  parts: Group[];
  back: Group[];
  bibliography: { heading: string; items: { id: string; text: string }[] }[];
  timeline: { when: string; what: string; where: string }[];
  timelineHead: string[];
  timelineTitle: string;
};

export const book = data as unknown as BookData;

// 앞붙이·부·뒷붙이를 읽는 순서대로 이은 목록
export const groups: Group[] = [...book.front, ...book.parts, ...book.back];

export type Entry = { section: Section; chapter: Chapter; group: Group };

export const entries: Entry[] = groups.flatMap((group) =>
  group.chapters.flatMap((chapter) => chapter.sections.map((section) => ({ section, chapter, group }))),
);

export function findEntry(slug: string) {
  const i = entries.findIndex((e) => e.section.slug === slug);
  return i < 0 ? null : { ...entries[i], prev: entries[i - 1] ?? null, next: entries[i + 1] ?? null };
}

// 절 제목을 화면에 보일 때: "3-1 가짜를 만드는 AI", 장과 절이 같은 경우(프롤로그 등)는 장 이름만
export function sectionHeading(e: Entry) {
  return e.section.num ? `${e.section.num} ${e.section.title}` : `${e.chapter.label} ${e.chapter.title}`;
}

export function chapterHeading(chapter: Chapter) {
  return chapter.label === chapter.title ? chapter.label : `${chapter.label} ${chapter.title}`;
}

export const BOOK_PATH = "/book/ai-safety";
export const BOOK_COVER = "/book/ai-safety-cover.webp";
