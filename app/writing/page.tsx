import type { Metadata } from "next";
import { PageIntro } from "../components";
import archive from "../data/writing-archive.json";
import WritingArchive from "./WritingArchive";
import WritingPhotos from "./WritingPhotos";

export const metadata: Metadata = { title: "글 | 송경호", description: "AI 정치, 민주주의, 인권과 동아시아에 관한 칼럼·기고·에세이" };

export default function WritingPage() {
  const summaries = archive
    .filter((item) => item.section !== "보도")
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
