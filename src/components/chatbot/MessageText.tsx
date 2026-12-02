"use client";

const MD_LINK_RE = /\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g;
const URL_RE = /(https?:\/\/[^\s)]+)/g;
// Trailing unclosed markdown link: `[label` or `[label](url-without-close-paren`
const PARTIAL_MD_TAIL_RE = /\[[^\]]*$|\[[^\]]*\]\([^)]*$/;

type Segment =
  | { kind: "text"; value: string }
  | { kind: "link"; label: string; href: string };

function parse(text: string): Segment[] {
  const segments: Segment[] = [];
  let cursor = 0;
  for (const m of text.matchAll(MD_LINK_RE)) {
    const start = m.index ?? 0;
    if (start > cursor) {
      segments.push({ kind: "text", value: text.slice(cursor, start) });
    }
    segments.push({ kind: "link", label: m[1], href: m[2] });
    cursor = start + m[0].length;
  }
  if (cursor < text.length) {
    segments.push({ kind: "text", value: text.slice(cursor) });
  }
  return segments;
}

function renderText(value: string, keyPrefix: string) {
  // While streaming, hold off auto-linking inside an unclosed [...]( so the
  // user doesn't see a clickable bare URL flicker before the link completes.
  const partial = value.match(PARTIAL_MD_TAIL_RE);
  const safeEnd = partial?.index ?? value.length;
  const linkable = value.slice(0, safeEnd);
  const deferred = value.slice(safeEnd);
  const parts = linkable.split(URL_RE);
  return (
    <>
      {parts.map((part, i) =>
        /^https?:\/\//.test(part) ? (
          <a
            key={`${keyPrefix}-u-${i}`}
            href={part}
            target="_blank"
            rel="noopener noreferrer"
            className="text-accentBlue hover:text-accentBlue/80 underline underline-offset-2 break-all"
          >
            {part}
          </a>
        ) : (
          part
        ),
      )}
      {deferred}
    </>
  );
}

export function MessageText({ text }: { text: string }) {
  const segments = parse(text);
  return (
    <>
      {segments.map((seg, i) =>
        seg.kind === "link" ? (
          <a
            key={`l-${i}`}
            href={seg.href}
            target="_blank"
            rel="noopener noreferrer"
            className="text-accentBlue hover:text-accentBlue/80 underline underline-offset-2"
          >
            {seg.label}
          </a>
        ) : (
          <span key={`t-${i}`}>{renderText(seg.value, `t-${i}`)}</span>
        ),
      )}
    </>
  );
}
