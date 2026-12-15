import type { Metadata } from "next";
import { PageIntro } from "../components";
import archive from "../data/writing-archive.json";
import WritingArchive from "./WritingArchive";
import WritingPhotos from "./WritingPhotos";

export const metadata: Metadata = { title: "글 | 송경호", description: "AI 정치, 민주주의, 인권과 동아시아에 관한 칼럼·기고·에세이" };

// 작성일(토론문은 토론·발표 날짜) 기준 최신순. 월·일이 없는 항목은 0으로 쳐서 같은 해의 맨 뒤로 가고,
// 날짜가 같으면 JSON의 순서를 그대로 둔다(Array.prototype.sort는 안정 정렬).
function dateKey(item: { year: string | null; month: string | null; day: string | null }) {
  return Number(item.year ?? 0) * 10000 + Number(item.month ?? 0) * 100 + Number(item.day ?? 0);
}

export default function WritingPage() {
  const summaries = archive
    .filter((item) => item.section !== "보도")
    .sort((a, b) => dateKey(b) - dateKey(a))
    .map(({ slug, title, publication, issue, year, month, day, section, kind, sourceUrl, migrationStatus, note }) => ({
      slug, title, publication, issue, year, month, day, section, kind, sourceUrl, migrationStatus, note,
    }));
  // 번역은 따로 낸 사이트(AI 안전 번역, /ai-safety-translations/)로 옮겼다. 옛 주소 /translations/<slug>는 그쪽으로 넘긴다.
  return (
    <main className="inner-page">
      <PageIntro eyebrow="WRITING" title="글" />
      <WritingPhotos />
      <WritingArchive archive={summaries} />
    </main>
  );
}
