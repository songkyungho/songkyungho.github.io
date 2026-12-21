"""『AI 안전』 웹판 데이터를 정본 hwpx에서 뽑는다.

정본(저자가 한글에서 고친 리뷰용 hwpx)의 문단 스타일 번호로 구조를 읽어
app/data/book.json(부·장·절·블록)과 public/book/img/(그림)를 만든다.
원고를 고친 뒤 이 스크립트를 다시 돌리면 웹판이 따라간다.

사용: python3 scripts/build_book.py <정본.hwpx> --force

2026-12-21부터 웹판 데이터(app/data/book.json)가 정본이다(저자 결정). 그 뒤의 교정은
book.json에만 있으므로, 이 스크립트를 다시 돌리면 교정이 사라진다. 그래서 --force 없이는 돌지 않는다.
"""
import html
import io
import json
import re
import sys
import zipfile
from pathlib import Path

from PIL import Image

if "--force" not in sys.argv:
    sys.exit("book.json이 정본이다(2026-12-21). hwpx에서 다시 뽑으면 그 뒤의 교정이 사라진다. 정말 다시 뽑으려면 --force를 붙인다.")
sys.argv = [a for a in sys.argv if a != "--force"]


ROOT = Path(__file__).resolve().parent.parent
OUT_JSON = ROOT / "app" / "data" / "book.json"
OUT_IMG = ROOT / "public" / "book" / "img"
PLACES = ROOT / "scripts" / "book_figure_places.json"
MAX_W = 1600

P = re.compile(r"<hp:p\b[^>]*>(?:(?!<hp:p\b).)*?</hp:p>", re.S)
T = re.compile(r"<hp:t(?: [^>]*)?>(.*?)</hp:t>", re.S)

# 정본의 문단 스타일 번호(paraPrIDRef)
PART_LABEL, PART_TITLE = "45", "46"
CH_LABEL, CH_TITLE = "47", "48"
SECTION = "49"
LEAD, BODY, EPIGRAPH, SIGN = "35", "34", "36", "37"
FIG, CAPTION = "40", "41"
BOX_TITLE, BOX_BODY = "42", "43"
NOTE = "38"
BIB_HEAD, BIB = "50", "39"
CELL = "44"
COVER = {"56": "kicker", "57": "title", "58": "subtitle", "59": "author", "60": "affiliation"}

SLUG = {"프롤로그": "prologue", "서론": "introduction", "에필로그": "epilogue", "부록": "after-reading"}


def text_of(seg: str) -> str:
    seg = seg.replace("<hp:lineBreak/>", "\n")
    raw = "".join(T.findall(seg)).replace("<hp:lineBreak/>", "\n")
    return html.unescape(re.sub(r"<[^>]+>", "", raw)).strip()


def split_caption(t: str):
    t = re.sub(r"\s+", " ", t).strip()
    m = re.match(r"^((?:그림|사진)\s*\d+-\d+)\s+(.*)$", t)
    label, rest = (m.group(1), m.group(2)) if m else ("", t)
    urls = []
    if "원자료:" in rest:
        rest, src = rest.split("원자료:", 1)
        urls = [u.strip() for u in src.split(";") if u.strip()]
    return label, rest.strip(), urls


def save_image(z: zipfile.ZipFile, item: str, manifest: dict) -> str:
    href = manifest[item]
    data = z.read(href)
    im = Image.open(io.BytesIO(data))
    if im.width > MAX_W:
        im = im.resize((MAX_W, round(im.height * MAX_W / im.width)), Image.LANCZOS)
    name = f"{item}.webp"
    if im.mode not in ("RGB", "RGBA"):
        im = im.convert("RGBA" if "transparency" in im.info else "RGB")
    im.save(OUT_IMG / name, "WEBP", quality=86, method=6)
    return f"/book/img/{name}", im.width, im.height


# ---------- 그림 자리 옮기기 ----------
def place_figures(section, places):
    figs = [b for b in section["blocks"] if b["type"] == "figure"]
    rest = [b for b in section["blocks"] if b["type"] != "figure"]
    out, left = list(rest), []
    for f in figs:
        rule = places.get(f["label"])
        if not rule:
            left.append(f); continue
        key, pre = ("box", rule["afterBox"]) if "afterBox" in rule else ("p", rule["after"])
        idx = None
        for i, b in enumerate(out):
            if key == "box" and b["type"] == "box" and b["title"].startswith(pre):
                idx = i
            elif key == "p" and b["type"] in ("p", "lead") and b["text"].startswith(pre):
                idx = i
        if idx is None:
            raise SystemExit(f"그림 자리를 못 찾음: {f['label']} → {pre}")
        j = idx + 1
        while j < len(out) and out[j]["type"] == "figure":  # 같은 자리에 앞서 놓은 그림 뒤로
            j += 1
        out.insert(j, f)
    section["blocks"] = out + left


# ---------- 내주 → 참고문헌 링크 ----------
ALIAS = {
    "EU 집행위": "European Commission", "EU 규정": "European Union", "백악관": "백악관", "G7": "G7",
    "UK AISI": "UK AI", "일본 AISI": "AI Safety Institute(Japan)", "AISI Japan": "AI Safety Institute(Japan)",
    "캐나다 정부": "캐나다 혁신", "교황청": "Pope Leo", "The Elders": "Global Nobel", "뉴욕주지사실": "State of New York",
    "Nobel Prize": "The Nobel Foundation", "SCMP": "South China Morning Post", "ABC17": "ABC17", "정책브리핑": "대한민국 정책브리핑",
    "Singapore Consensus": "「Singapore Consensus", "red-lines.ai": "「AI 레드라인", "UK Government": "UK Government",
    "gov.uk": "UK Government", "TechPolicy": "TechPolicy", "Washington Post": "The Washington Post", "젠슨 황": "젠슨 황",
    "METR": "METR", "유엔 총회 결의 A/RES/79/325": "United Nations General Assembly", "유엔": "Independent International Scientific Panel",
    "핀란드 대통령실": "핀란드 대통령실", "프랑스 외교부": "프랑스 외교부", "인도 정부 PIB": "인도 정부 PIB",
    "AI 윤리 레터": "민기", "Fox 8": "Fox 8", "CWA": "Communications Workers", "FBI": "FBI", "국회입법조사처": "국회입법조사처",
    "Hassabis": "Hassabis", "Amodei": "Amodei", "Coeckelbergh": "Coeckelbergh",
}
DATE = re.compile(r"((?:19|20)\d\d)\.\s?(\d{1,2})\.(?:\s?(\d{1,2}))?")
UNIT = re.compile(r"^(?P<names>.*?)\s*(?P<y>(?:19|20)\d\d)(?:\.(?P<m>\d{1,2})(?:\.(?P<d>\d{1,2}))?)?(?P<l>[a-z])?(?:[·.][\d.·]+)?(?:,.*)?$")


# UK AISI 글은 참고문헌에 내주 기호가 적혀 있지 않아 본문의 쓰임으로 짝지었다
UK_AISI_TAGS = {
    "How fast is autonomous AI cyber capability advancing": "UK AISI 2026a",
    "Incident Report: unsanctioned agent behaviour": "UK AISI 2026b",
    "Our evaluation of Claude Mythos Preview": "UK AISI 2026c",
    "What can sandboxed AI agents learn": "UK AISI 2026d",
    "Evaluating whether AI models would sabotage": "UK AISI 2026e",
    "Ask Don't Tell": "UK AISI 2026f",
}
STOPW = set("the and for with from that this into over about https www com org 보도 2024 2025 2026 2027".split())


def words(t):
    return {w.lower() for w in re.findall(r"[A-Za-z]{3,}|[가-힣]{2,}|\d{3,}", t)} - STOPW


def bib_keys(items):
    keys = []
    for it in items:
        t = it["text"]
        tags = re.findall(r"(?:내주|약물)\s*'([^']+)'", t) + re.findall(r"(?:내주|약물) '[^']+', '([^']+)'", t)
        head = re.split(r"[,(「『]", t, 1)[0].strip()
        dates = {f"{a}.{int(b)}" + (f".{int(c)}" if c else "") for a, b, c in DATE.findall(t)}
        dates |= {f"{a}.{int(b)}" for a, b, c in DATE.findall(t)}
        ym = re.search(r"(?<!\d)((?:19|20)\d\d)(?!\d)", t)
        fd = DATE.search(t)
        first = (f"{fd.group(1)}.{int(fd.group(2))}" + (f".{int(fd.group(3))}" if fd.group(3) else "")) if fd else ""
        tags += [tag for title, tag in UK_AISI_TAGS.items() if title in t]
        keys.append({"id": it["id"], "tags": tags, "head": head, "full": t, "dates": dates, "first": first, "year": ym.group(1) if ym else "", "words": words(t)})
    return keys


def pick(cand, ctx, name):
    """후보가 여럿이면 문단 낱말과 겹치는 정도로 고른다. 가리지 못하면 연결하지 않는다."""
    if len(cand) == 1:
        return cand[0]["id"]
    nm = words(name)
    sc = sorted(((len((k["words"] - nm) & ctx), i, k) for i, k in enumerate(cand)), key=lambda x: (-x[0], x[1]))
    if sc[0][0] >= 2 and (len(sc) == 1 or sc[0][0] > sc[1][0]):
        return sc[0][2]["id"]
    if len({k["first"] for k in cand}) == 1 and cand[0]["first"].count(".") == 2:  # 같은 날 같은 매체의 기사 둘: 앞의 것
        return cand[0]["id"]
    return None


def match_unit(u, keys, prev=None, ctx=frozenset()):
    u = u.strip()
    if prev and re.fullmatch(r"(?:19|20)\d\d[a-z]", u):  # '과학기술정보통신부 2026a; 2026b'의 2026b
        u = f"{prev} {u}"
    if re.match(r"^한 \d", u):
        return next((k["id"] for k in keys if "한국어판" in k["full"]), None)
    for k in keys:  # 내주 기호가 참고문헌에 그대로 적힌 경우
        if any(u == tag or u.startswith(tag + ",") for tag in k["tags"]):
            return k["id"]
    m = UNIT.match(u)
    if not m:
        return None
    names = [n.strip() for n in m.group("names").split(",") if n.strip()]
    if not names:
        return None
    name = re.sub(r"\s*외$", "", names[0]).split("·")[0].strip()
    want = ALIAS.get(name, name)
    y, mo, d = m.group("y"), m.group("m"), m.group("d")
    cand = [k for k in keys if (k["head"].startswith(want) or k["full"].startswith(want)) and (k["year"] == y or y in k["full"])]
    if not cand:  # 묶음 항목 안에 이름이 들어 있는 경우(예: '보도: Guardian 2025. 6. 25')
        nm = re.sub(r"\s*외$", "", names[0]).strip()
        cand = [k for k in keys if re.search(r"(?<![가-힣A-Za-z])" + re.escape(ALIAS.get(nm, nm)), k["full"]) and y in k["full"]]
    if not cand:
        return None
    if mo:
        ds = f"{y}.{int(mo)}" + (f".{int(d)}" if d else "")
        cand = [k for k in cand if k["first"] == ds] or [k for k in cand if ds in k["dates"]] or cand
    if " 외" in names[0] or "·" in names[0]:  # 공저 표기는 공저 항목을 앞세운다
        cand = [k for k in cand if "외" in k["head"] or "·" in k["head"]] or cand
    return pick(cand, ctx, " ".join(names))


PAREN = re.compile(r"\(([^()]*(?:\([^()]*\)[^()]*)*)\)")


# 자동으로 가리지 못하거나 잘못 가리는 내주. (절, 내주) → 그 절에서 나오는 순서대로 항목 본문의 일부(None이면 연결하지 않음)
OVERRIDE = {
}


# 묶음 항목('CNN(2026. 3. 9·3. 26), CNBC(2026. 4. 8): …')처럼 이름·날짜로 가릴 수 없는 내주
GLOBAL = {
    "CNN 2026.3.26": "공급망 위험' 소송", "CNBC 2026.4.8": "공급망 위험' 소송",
    "US News 2026.3.28": "중간선거 AI 딥페이크", "유엔 2026, GA/12751": "GA/12751",
    "The Register 2026.7.16": "OpenAI admits GPT-5.6", "과학기술정보통신부 2026.5.7": "데이터센터 산업 진흥",
    "OpenAI 2026.9": "Navier–Stokes",
}


def link_citations(text, keys, stats, slug=None, seen=None):
    """문장을 [{t}, {t, ref}] 조각으로 나눈다. 괄호 안 내주 단위마다 참고문헌 id를 단다."""
    out, last = [], 0
    ctx = words(text)
    for m in PAREN.finditer(text):
        inner = m.group(1)
        if not re.search(r"(?:19|20)\d\d|^한 \d", inner):
            continue
        units = re.split(r"(;\s*)", inner)
        pieces, hit, prev = [], False, None
        for u in units:
            if re.fullmatch(r";\s*", u):
                pieces.append({"t": u}); continue
            ov = OVERRIDE.get((slug, u.strip()))
            if u.strip() in GLOBAL:
                ref = next(k["id"] for k in keys if GLOBAL[u.strip()] in k["full"])
            elif ov is not None:
                k_ = (slug, u.strip()); n_ = seen.get(k_, 0); seen[k_] = n_ + 1
                want_ = ov[min(n_, len(ov) - 1)]
                ref = next((k["id"] for k in keys if want_ and want_ in k["full"]), None)
            else:
                ref = match_unit(u, keys, prev, ctx)
            mm = re.match(r"^(.*?)\s*(?:19|20)\d\d", u.strip())
            if mm and mm.group(1):
                prev = mm.group(1)
            stats["units"] += 1
            if ref:
                hit = True; stats["linked"] += 1
                pieces.append({"t": u, "ref": ref})
            else:
                stats["miss"].append(u.strip())
                pieces.append({"t": u})
        if not hit:
            continue
        out.append({"t": text[last:m.start()] + "("})
        out += pieces
        out.append({"t": ")"})
        last = m.end()
    out.append({"t": text[last:]})
    merged = []
    for p in out:
        if merged and "ref" not in p and "ref" not in merged[-1]:
            merged[-1]["t"] += p["t"]
        elif p["t"]:
            merged.append(p)
    return merged


def main(src: str):
    z = zipfile.ZipFile(src)
    x = z.read("Contents/section0.xml").decode("utf-8")
    hpf = z.read("Contents/content.hpf").decode("utf-8")
    manifest = dict(re.findall(r'<opf:item id="([^"]+)" href="([^"]+)"', hpf))
    OUT_IMG.mkdir(parents=True, exist_ok=True)
    for old in OUT_IMG.glob("*.webp"):
        old.unlink()

    rows = []
    for m in P.finditer(x):
        s = m.group(0)
        rows.append((re.search(r'paraPrIDRef="(\d+)"', s).group(1), text_of(s), re.findall(r'binaryItemIDRef="([^"]+)"', s)))

    book = {"cover": {}, "bio": "", "notes": [], "parts": [], "bibliography": [], "timeline": []}
    part = None
    chapter = None
    section = None
    pending_label = None
    zone = "front"
    box = None
    last_fig = None
    cells = []

    def new_section(slug, num, title):
        nonlocal section
        section = {"slug": slug, "num": num, "title": title, "blocks": []}
        chapter["sections"].append(section)

    for pp, t, imgs in rows:
        if pp in COVER and t:
            book["cover"][COVER[pp]] = t
            continue
        if pp == "48" and t == "저자 소개":
            zone = "bio"
            continue
        if zone == "bio" and pp == "35":
            book["bio"] = t
            continue
        if pp == "48" and t == "일러두기":
            zone = "notes"
            continue
        if pp == NOTE and zone == "notes":
            book["notes"].append(re.sub(r"^\d+\.\s*", "", t))
            continue
        if pp == PART_LABEL:
            part = {"label": t, "title": "", "chapters": []}
            book["parts"].append(part)
            continue
        if pp == PART_TITLE:
            part["title"] = t
            continue
        if pp == CH_LABEL:
            pending_label = t
            if t in ("권말", "연표"):
                zone = "back-" + t
            continue
        if pp == CH_TITLE and pending_label:
            label = pending_label
            pending_label = None
            if label in ("권말",):
                zone = "bib"
                continue
            if label == "연표":
                zone = "timeline"
                book["timelineTitle"] = t
                continue
            zone = "body"
            if label in SLUG:
                holder = {"label": "", "title": "", "chapters": []}
                if label in ("프롤로그", "서론"):
                    book.setdefault("front", []).append(holder)
                else:
                    book.setdefault("back", []).append(holder)
                chapter = {"label": label, "title": t, "slug": SLUG[label], "sections": []}
                holder["chapters"].append(chapter)
                new_section(SLUG[label], "", t)
            else:
                num = re.sub(r"\D", "", label)
                chapter = {"label": label, "title": t, "slug": f"ch{num}", "sections": []}
                part["chapters"].append(chapter)
                section = None
            continue
        if zone == "bib":
            if pp == CH_TITLE:  # 연표에는 장 표지 문단이 없고 제목만 있다
                zone = "timeline"
                book["timelineTitle"] = t
                continue
            if pp == BIB_HEAD:
                book["bibliography"].append({"heading": t, "items": []})
            elif pp == BIB and t:
                n = sum(len(g["items"]) for g in book["bibliography"]) + 1
                book["bibliography"][-1]["items"].append({"id": f"ref-{n}", "text": t})
            continue
        if zone == "timeline":
            if pp == CELL:
                cells.append(t)
            continue
        if zone != "body" or chapter is None:
            continue
        if pp == SECTION:
            m = re.match(r"^([0-9E]+-\d+)\s+(.*)$", t)
            num, title = (m.group(1), m.group(2)) if m else ("", t)
            new_section(num.lower(), num, title)
            box = None
            continue
        if section is None:
            continue
        if pp == FIG and imgs:
            url, w, h = save_image(z, imgs[0], manifest)
            last_fig = {"type": "figure", "src": url, "width": w, "height": h, "label": "", "caption": "", "sources": []}
            section["blocks"].append(last_fig)
            box = None
            continue
        if pp == CAPTION and last_fig is not None:
            last_fig["label"], last_fig["caption"], last_fig["sources"] = split_caption(t)
            last_fig = None
            continue
        if pp == BOX_TITLE:
            box = {"type": "box", "title": re.sub(r"^〈참고〉\s*", "", t), "paragraphs": []}
            section["blocks"].append(box)
            continue
        if pp == BOX_BODY and box is not None:
            box["paragraphs"].append(t)
            continue
        if not t:
            continue
        box = None
        kind = {LEAD: "lead", EPIGRAPH: "epigraph", SIGN: "sign"}.get(pp, "p")
        section["blocks"].append({"type": kind, "text": t})

    head, body = cells[:3], cells[3:]
    book["timeline"] = [{"when": body[i], "what": body[i + 1], "where": body[i + 2]} for i in range(0, len(body) - 2, 3)]
    book["timelineHead"] = head

    # 머리말 없이 바로 절로 들어가는 장(에필로그)의 빈 첫 절을 뺀다
    for group in book.get("front", []) + book["parts"] + book.get("back", []):
        for ch in group["chapters"]:
            ch["sections"] = [sec for sec in ch["sections"] if sec["blocks"]]

    places = {k: v for k, v in json.loads(PLACES.read_text(encoding="utf-8")).items() if not k.startswith("_")}
    keys = bib_keys([it for g in book["bibliography"] for it in g["items"]])
    stats = {"units": 0, "linked": 0, "miss": []}
    for group in book.get("front", []) + book["parts"] + book.get("back", []):
        for ch in group["chapters"]:
            for sec in ch["sections"]:
                place_figures(sec, places)
                seen = {}
                for b in sec["blocks"]:
                    if b["type"] in ("p", "lead"):
                        b["runs"] = link_citations(b["text"], keys, stats, sec["slug"], seen)
                    elif b["type"] == "box":
                        b["runs"] = [link_citations(p, keys, stats, sec["slug"], seen) for p in b["paragraphs"]]
    print(f"내주 {stats['units']}개 가운데 {stats['linked']}개 연결")
    if stats["miss"]:
        print("연결 못 한 내주:", "; ".join(sorted(set(stats["miss"]))))

    # 절마다 요지 한 줄(나중에 저자가 쓴다). 지금은 비워 둔다.
    for group in book.get("front", []) + book["parts"] + book.get("back", []):
        for ch in group["chapters"]:
            for sec in ch["sections"]:
                sec.setdefault("summary", "")

    OUT_JSON.write_text(json.dumps(book, ensure_ascii=False, indent=1), encoding="utf-8")
    n_sec = sum(len(c["sections"]) for g in book.get("front", []) + book["parts"] + book.get("back", []) for c in g["chapters"])
    n_fig = sum(1 for g in book.get("front", []) + book["parts"] + book.get("back", []) for c in g["chapters"] for s in c["sections"] for b in s["blocks"] if b["type"] == "figure")
    print(f"절 {n_sec}, 그림 {n_fig}, 참고문헌 {sum(len(b['items']) for b in book['bibliography'])}, 연표 {len(book['timeline'])}")


if __name__ == "__main__":
    main(sys.argv[1])
