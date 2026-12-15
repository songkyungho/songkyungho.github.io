import type { Block } from "./book";

function host(url: string) {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return url;
  }
}

export function Blocks({ blocks }: { blocks: Block[] }) {
  return (
    <>
      {blocks.map((b, i) => {
        if (b.type === "figure") {
          return (
            <figure className="book-figure" key={i}>
              {/* eslint-disable-next-line @next/next/no-img-element -- 정적 내보내기라 next/image 최적화를 쓰지 않는다 */}
              <img src={b.src} width={b.width} height={b.height} alt={b.caption.split(".")[0]} loading="lazy" decoding="async" />
              <figcaption>
                {b.label && <strong>{b.label}</strong>} {b.caption}
                {b.sources.length > 0 && (
                  <span className="book-figure-src">
                    원자료:{" "}
                    {b.sources.map((u, k) => (
                      <span key={u}>{k > 0 && ", "}<a href={u} target="_blank" rel="noopener noreferrer">{host(u)}</a></span>
                    ))}
                  </span>
                )}
              </figcaption>
            </figure>
          );
        }
        if (b.type === "box") {
          return (
            <details className="book-box" key={i}>
              <summary><span>참고</span> {b.title}</summary>
              {b.paragraphs.map((p, k) => <p key={k}>{p}</p>)}
            </details>
          );
        }
        if (b.type === "epigraph") return <blockquote className="book-epigraph" key={i}>{b.text}</blockquote>;
        if (b.type === "sign") return <p className="book-sign" key={i}>{b.text}</p>;
        return <p className={b.type === "lead" ? "book-lead" : undefined} key={i}>{b.text}</p>;
      })}
    </>
  );
}
