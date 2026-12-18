import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

// `pnpm build`(next build, output: "export")가 out/에 쓴 정적 HTML을 읽는다.
async function render(path = "/") {
  const file = path === "/" ? "index.html" : `${path.replace(/^\//, "")}.html`;
  return readFile(new URL(`../out/${file}`, import.meta.url), "utf8");
}

function escapeRegExp(text) {
  return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

// React가 HTML에 쓰는 방식대로 이스케이프한다.
function escapeHtml(text) {
  return text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#x27;");
}

// 번역문 한 문단에서 '옮기지 않은 영어 문장'으로 볼 {latin: 라틴 글자 수, words: 영어 낱말 수}. 일부러 영어로 두는 것은 세지 않는다.
// - 코드 덩어리(```로 시작), 따옴표 안의 영어 이름('"Advanced AI Scaling Framework"에서 …로 변경')
// - 기관·사람 이름처럼 대문자로 시작하는 낱말이 이어지는 고유명사('OWASP Top 10 for …', 'Olli Järviniemi Alexandra …')
// - 경로·파일 이름·명령 인자·버전처럼 기호나 숫자가 섞인 낱말('status_poll.sh', '/api/v1', '--max-time', 'python3')과 약어('UDP')
// - 쉼표로 이어진 도구 이름 목록('strings, file, xxd, binwalk') — 영어 문장은 접속사 없이 셋 넘게 잇지 않는다
// 모델이 영어 문장을 그대로 남긴 경우('We build this evaluation from partial, de-identified Codex conversations …')는 그대로 센다.
function proseLatin(part) {
  if (part.trim().startsWith("```")) return { latin: 0, words: 0 };
  const text = part
    .replace(/["“'‘][^"”'’]*["”'’]/g, " ")
    .replace(/(?<![\p{L}\p{N}])\p{Lu}[\p{L}'’]*\.?(?:[,\s]+(?:\p{Lu}[\p{L}'’]*\.?|\d+|&|for|and|of|the))+/gu, " ")
    .split(/\s+/)
    .filter((token) => !/[\d_/\\{}[\]<>=|#$@`~*]|^[-.]|\.\w/.test(token) && !/^\p{Lu}{2,}\p{P}*$/u.test(token))
    .join(" ")
    .replace(/(?:[a-z][\w.+-]*,\s+){2,}[a-z][\w.+-]*/g, " ");
  return { latin: (text.match(/[A-Za-z]/g) ?? []).length, words: (text.match(/[A-Za-z]{2,}/g) ?? []).length };
}

test("exports the home page", async () => {
  const html = await render();
  assert.match(html, /^<!DOCTYPE html>/i);
  assert.match(html, /<title>송경호 \| Kyungho David Song<\/title>/);
  assert.match(html, /인공지능안전연구소 선임연구원/);
  assert.match(html, /FEATURED/);
  // 스타터 템플릿 흔적이 남지 않았는지
  assert.doesNotMatch(html, /Your site is taking shape|Building your site|codex-preview/i);
});

test("renders the AI safety site banners from projects.json", async () => {
  const projects = JSON.parse(
    await readFile(new URL("../app/data/projects.json", import.meta.url), "utf8"),
  );
  const sites = JSON.parse(await readFile(new URL("../app/data/sites.json", import.meta.url), "utf8"));
  const html = await render();

  assert.match(html, /<ul class="project-links">/);
  for (const link of projects.links) {
    assert.match(html, new RegExp(escapeRegExp(escapeHtml(link.title))), `banner title: ${link.title}`);
    assert.match(html, new RegExp(escapeRegExp(escapeHtml(link.description))), `banner description: ${link.title}`);
    assert.match(html, new RegExp(`href="${escapeRegExp(escapeHtml(link.url))}"`), `banner url: ${link.title}`);
    // 배너 섬네일은 프로젝트 페이지(sites.json)의 같은 사이트 이미지를 쓴다.
    await readFile(new URL(`../public${link.image}`, import.meta.url));
    assert.match(html, new RegExp(`src="${escapeRegExp(link.image)}"`), `banner image: ${link.title}`);
    const site = sites.find((item) => item.url === link.url);
    assert.equal(site?.image, link.image, `same thumbnail as /projects: ${link.title}`);
  }

  // 프로젝트 페이지의 운영 중 사이트를 배너로 두고, 같은 크기로 한 줄에 셋씩 둔다. "home": false인 사이트는 프로젝트 페이지에만 둔다.
  const list = html.match(/<ul class="project-links">([\s\S]*?)<\/ul>/)?.[1] ?? "";
  assert.equal((list.match(/<li>/g) ?? []).length, projects.links.length);
  for (const site of sites.filter((item) => item.status === "운영 중")) {
    assert.equal(projects.links.some((link) => link.url === site.url), site.home !== false, `banner for site: ${site.name}`);
  }
  // 배너 순서: 다이제스트, 뉴스, 라이브러리.
  assert.deepEqual(projects.links.slice(0, 3).map((link) => link.title), ["AI 안전 다이제스트", "AI 안전 뉴스", "AI 안전 라이브러리"]);

  // FEATURED 여섯 칸: 책 웹판과 프로젝트 카드, 최신 연구·보고서 한 칸, 골라 둔 연구(featuredResearch). 배너에 있는 사이트는 다시 싣지 않는다.
  const featured = html.match(/FEATURED<\/p>([\s\S]*?)<\/section>/)?.[1] ?? "";
  assert.equal((featured.match(/class="video-card featured-card"/g) ?? []).length, 6);
  assert.equal(projects.cards.length + 1 + projects.featuredResearch.length, 6);
  const research = JSON.parse(await readFile(new URL("../app/data/research-archive.json", import.meta.url), "utf8"));
  for (const { slug } of projects.featuredResearch) {
    const item = research.find((entry) => entry.slug === slug);
    assert.ok(item, `featuredResearch slug: ${slug}`);
    assert.match(featured, new RegExp(escapeRegExp(escapeHtml(item.title))), `featured research: ${slug}`);
  }
  assert.match(featured, /최신 (논문|컨퍼런스 페이퍼|보고서)/);
  for (const link of projects.links) {
    assert.doesNotMatch(featured, new RegExp(`href="${escapeRegExp(escapeHtml(link.url))}"`), `not featured twice: ${link.title}`);
  }
});

test("redirects every old /translations/<slug> address to the translation site", async () => {
  // 번역은 따로 낸 사이트(AI 안전 번역)로 옮겼다. 옛 주소는 public/translations/<slug>.html 이 새 주소로 넘긴다.
  const { readdir } = await import("node:fs/promises");
  const files = (await readdir(new URL("../public/translations/", import.meta.url))).filter((f) => f.endsWith(".html"));
  assert.ok(files.length >= 118, `redirect pages: ${files.length}`);
  for (const file of files) {
    const slug = file.replace(/\.html$/, "");
    const html = await render(`/translations/${slug}`);
    const url = `https://songkyungho.github.io/ai-safety-translations/${slug}/`;
    assert.match(html, new RegExp(`http-equiv="refresh" content="0; url=${escapeRegExp(url)}"`), `refresh: ${slug}`);
    assert.match(html, new RegExp(`rel="canonical" href="${escapeRegExp(url)}"`), `canonical: ${slug}`);
  }
  const writing = await render("/writing");
  assert.doesNotMatch(writing, /href="\/translations\//, "writing page no longer lists translations");
});

test("lists writing newest first by date, not by the order in the data file", async () => {
  // 토론문을 새로 더하면 JSON 맨 앞에 붙어 '전체' 탭 위쪽을 차지하던 일이 있었다. 목록은 날짜로 정렬한다.
  const archive = JSON.parse(
    await readFile(new URL("../app/data/writing-archive.json", import.meta.url), "utf8"),
  );
  const key = (item) => Number(item.year ?? 0) * 10000 + Number(item.month ?? 0) * 100 + Number(item.day ?? 0);
  const expected = archive
    .filter((item) => item.section !== "보도")
    .map((item, index) => ({ item, index }))
    .sort((a, b) => key(b.item) - key(a.item) || a.index - b.index)
    .map(({ item }) => escapeHtml(item.title));
  const html = await render("/writing");
  const list = html.match(/<div class="writing-list archive-writing-list">([\s\S]*?)<\/section>/)?.[1] ?? "";
  const titles = [...list.matchAll(/<h3>([\s\S]*?)<\/h3>/g)].map((match) => match[1]);
  assert.deepEqual(titles, expected);
});

test("exports every writing archive entry as a flat .html page", async () => {
  const archive = JSON.parse(
    await readFile(new URL("../app/data/writing-archive.json", import.meta.url), "utf8"),
  );
  for (const item of archive) {
    const html = await render(`/writing/archive/${item.slug}`);
    assert.match(html, new RegExp(`<h1>${escapeRegExp(escapeHtml(item.title))}</h1>`), `archive page: ${item.slug}`);
  }
});

test("lists every site from sites.json on /projects and links it from the menu", async () => {
  const sites = JSON.parse(await readFile(new URL("../app/data/sites.json", import.meta.url), "utf8"));
  const html = await render("/projects");
  assert.match(html, /<title>프로젝트 \| 송경호<\/title>/);
  for (const site of sites) {
    assert.ok(["운영 중", "종료"].includes(site.status), `status: ${site.name}`);
    assert.ok(Number.isInteger(site.since) && site.since >= 2000, `since: ${site.name}`);
    assert.match(html, new RegExp(escapeRegExp(escapeHtml(site.name))), `name: ${site.name}`);
    assert.match(html, new RegExp(escapeRegExp(escapeHtml(site.description))), `description: ${site.name}`);
    assert.match(html, new RegExp(`href="${escapeRegExp(escapeHtml(site.url))}"`), `url: ${site.name}`);
    // 섬네일: public/ 아래 파일이 있고 카드에 걸려 있다.
    await readFile(new URL(`../public${site.image}`, import.meta.url));
    assert.match(html, new RegExp(`src="${escapeRegExp(site.image)}"`), `image: ${site.name}`);
  }
  // 비공개 상황실(작업실)은 싣지 않는다.
  assert.doesNotMatch(html, /상황실|127\.0\.0\.1|localhost/);
  // 운영 중 묶음이 종료 묶음보다 앞에 온다. 종료된 사이트가 없으면 종료 묶음을 두지 않는다.
  if (sites.some((site) => site.status === "종료")) {
    assert.ok(html.indexOf("<h2>운영 중</h2>") < html.indexOf("<h2>종료</h2>"));
  } else {
    assert.doesNotMatch(html, /<h2>종료<\/h2>/);
  }
  // KILLER CODE는 프로젝트 페이지에서 뺐다(미디어 페이지에는 남긴다).
  assert.doesNotMatch(html, /KILLER CODE/);
  const home = await render();
  assert.match(home, /<a href="\/projects">프로젝트<\/a>/);
});
