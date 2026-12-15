"""『AI 안전』 웹판 데이터를 정본 hwpx에서 뽑는다.

정본(저자가 한글에서 고친 리뷰용 hwpx)의 문단 스타일 번호로 구조를 읽어
app/data/book.json(부·장·절·블록)과 public/book/img/(그림)를 만든다.
원고를 고친 뒤 이 스크립트를 다시 돌리면 웹판이 따라간다.

사용: python3 scripts/build_book.py <정본.hwpx>
"""
import html
import io
import json
import re
import sys
import zipfile
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
OUT_JSON = ROOT / "app" / "data" / "book.json"
OUT_IMG = ROOT / "public" / "book" / "img"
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
                book["bibliography"][-1]["items"].append(t)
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
