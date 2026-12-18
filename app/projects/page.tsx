import type { Metadata } from "next";
import { PageIntro } from "../components";
import sites from "../data/sites.json";

export const metadata: Metadata = {
  title: "프로젝트 | 송경호",
  description: "송경호가 만들고 운영하는 사이트 목록",
  alternates: { canonical: "/projects" },
};

type Site = { name: string; description: string; with?: string; since: number; status: string; url: string; image: string; home?: boolean };

// 운영 중인 것을 먼저, 같은 묶음 안에서는 시작 연도가 늦은 것부터. 같은 해는 데이터 순서대로.
const groups = ["운영 중", "종료"].map((status) => ({
  status,
  items: (sites as Site[])
    .map((site, index) => ({ site, index }))
    .filter(({ site }) => site.status === status)
    .sort((a, b) => b.site.since - a.site.since || a.index - b.index)
    .map(({ site }) => site),
}));

export default function ProjectsPage() {
  return (
    <main className="inner-page">
      <PageIntro eyebrow="PROJECTS" title="프로젝트" />
      {groups.filter((group) => group.items.length > 0).map((group) => (
        <section className="about-section" key={group.status}>
          <div className="about-section-title"><p className="eyebrow">{group.status === "운영 중" ? "ACTIVE" : "ARCHIVED"}</p><h2>{group.status}</h2></div>
          <div className="video-grid site-grid">
            {group.items.map((site) => (
              <a className="video-card" href={site.url} target="_blank" rel="noopener noreferrer" key={site.url}>
                <img src={site.image} alt="" width={960} height={536} loading="lazy" />
                <div className="video-meta">
                  <span>{site.status}</span>
                  <time>{site.since}년 시작</time>
                </div>
                <h3>{site.name}</h3>
                <p>{site.description}{site.with ? ` (${site.with})` : ""}</p>
              </a>
            ))}
          </div>
        </section>
      ))}
    </main>
  );
}
