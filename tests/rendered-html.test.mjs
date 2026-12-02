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
  const html = await render();

  assert.match(html, /<ul class="project-links">/);
  for (const link of projects.links) {
    assert.match(html, new RegExp(escapeRegExp(escapeHtml(link.title))), `banner title: ${link.title}`);
    assert.match(html, new RegExp(escapeRegExp(escapeHtml(link.description))), `banner description: ${link.title}`);
    assert.match(html, new RegExp(`href="${escapeRegExp(escapeHtml(link.url))}"`), `banner url: ${link.title}`);
  }

  // 여섯 배너를 같은 크기로 한 줄에 셋씩 둔다.
  const list = html.match(/<ul class="project-links">([\s\S]*?)<\/ul>/)?.[1] ?? "";
  assert.equal((list.match(/<li>/g) ?? []).length, projects.links.length);
});

test("exports each translation with the disclaimer and every source block paired", async () => {
  const { readdir } = await import("node:fs/promises");
  const dir = new URL("../app/data/translations/", import.meta.url);
  const writing = await render("/writing");
  for (const file of await readdir(dir)) {
    const doc = JSON.parse(await readFile(new URL(file, dir), "utf8"));
    assert.match(writing, new RegExp(`href="/translations/${escapeRegExp(doc.slug)}"`), `writing (blog) link: ${doc.slug}`);
    const html = await render(`/translations/${doc.slug}`);
    // 제목 안의 판 번호는 줄바꿈 방지 span으로 감싸므로 태그를 걷어 내고 비교한다
    const h1 = (html.match(/<h1>([\s\S]*?)<\/h1>/)?.[1] ?? "").replace(/<[^>]+>/g, "");
    assert.equal(h1, escapeHtml(doc.title), `title: ${doc.slug}`);
    assert.match(html, /LLM 자동번역 · 비공식 참고용/, `disclaimer: ${doc.slug}`);
    assert.match(html, new RegExp(`href="${escapeRegExp(escapeHtml(doc.source_url))}"`), `source link: ${doc.slug}`);
    const noteRows = doc.notes?.length ? doc.notes.length + 1 : 0; // 각주 구획 제목 + 각주
    assert.equal((html.match(/class="tr-row /g) ?? []).length, doc.blocks.length + noteRows, `paired rows: ${doc.slug}`);
    // 강조 표시가 모두 제자리를 찾아 렌더링됐는지 (번역문을 고쳐 표시 문구가 사라지면 여기서 걸린다)
    const marks = doc.blocks.flatMap((block) => block.marks ?? []);
    assert.equal((html.match(/<mark class="tr-safety">/g) ?? []).length, marks.filter((m) => m.k === "safety").length, `safety marks: ${doc.slug}`);
    assert.equal((html.match(/<strong class="tr-key">/g) ?? []).length, marks.filter((m) => m.k === "key").length, `key marks: ${doc.slug}`);
    // 번역문에 영어 원문이 그대로 남았거나(모델이 앞부분을 되풀이) 모델의 작업 흔적이 섞이지 않았는지
    for (const [n, block] of doc.blocks.entries()) {
      // verbatim: 참고문헌·기여자 이름처럼 일부러 옮기지 않은 블록
      if (!["p", "li"].includes(block.type) || block.untranslated || block.verbatim) continue;
      for (const part of block.ko.split("\n\n")) {
        // 남은 영어가 문장이라 할 만큼(8낱말 이상) 되고, 한글보다 훨씬 많으면 옮기지 않은 것으로 본다.
        const { latin, words } = proseLatin(part);
        const hangul = (part.match(/[가-힣]/g) ?? []).length;
        assert.ok(!(words >= 8 && latin > 3 * hangul), `untranslated English in block ${n}: ${doc.slug}`);
        assert.ok(!/다시 쓴다|다시 쓰겠다|번역하면 다음과 같다/.test(part), `model note left in block ${n}: ${doc.slug}`);
      }
    }
    // 각주: 본문에 남은 각주 본문 문단이 없고, 연결된 각주는 번역·원문 양쪽에 위첨자 링크가 있는지
    for (const note of doc.notes ?? []) {
      assert.match(html, new RegExp(`id="fn-${note.n}"`), `note ${note.n}: ${doc.slug}`);
      if (note.linked) assert.equal((html.match(new RegExp(`href="#fn-${note.n}" id="fnref-${note.n}-`, "g")) ?? []).length, 2, `note ref ${note.n}: ${doc.slug}`);
    }
    assert.ok(!doc.blocks.some((block) => block.type === "p" && /^\d{1,2}\s{2,}/.test(block.en)), `footnote left in body: ${doc.slug}`);
    // 번역 모델이 거절해 원문으로 남긴 블록은 안내문을 단다
    const untranslated = doc.blocks.filter((block) => block.untranslated).length;
    assert.equal((html.match(/class="tr-untranslated"/g) ?? []).length, untranslated, `untranslated notices: ${doc.slug}`);
    // 표는 번역·원문 두 칸 모두 표로 렌더링되는지
    const tables = doc.blocks.filter((block) => block.type === "table").length;
    assert.equal((html.match(/<table class="tr-table"/g) ?? []).length, tables * 2, `tables: ${doc.slug}`);
    // 상호 참조가 모두 링크로 렌더링되고, 가리키는 제목이 페이지에 있는지
    const refs = doc.blocks.flatMap((block) => block.refs ?? []);
    assert.equal((html.match(/<a class="tr-ref" href="#s\d+">/g) ?? []).length, refs.length, `cross-refs: ${doc.slug}`);
    for (const ref of refs) assert.match(html, new RegExp(`id="${ref.to}"`), `cross-ref target ${ref.to}: ${doc.slug}`);
  }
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
