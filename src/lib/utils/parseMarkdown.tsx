import React from "react";
import Image from "next/image";

// German spellings first, so "Häufige Gründe" becomes "haeufige-gruende" rather than
// "h-ufige-gr-nde"; NFKD then drops any other accents (é → e).
const TRANSLITERATE: Record<string, string> = { ä: "ae", ö: "oe", ü: "ue", ß: "ss" };

export function slugify(text: string): string {
  return (
    text
      .toLowerCase()
      .replace(/[äöüß]/g, (ch) => TRANSLITERATE[ch])
      .normalize("NFKD")
      .replace(/[̀-ͯ]/g, "")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/(^-|-$)/g, "") || "heading"
  );
}

/** Strip inline markdown to get plain text for ID generation. */
function stripInlineMarkdown(text: string): string {
  return text
    .replace(/\*\*(.+?)\*\*/g, "$1")
    .replace(/`(.+?)`/g, "$1")
    .replace(/\[(.+?)\]\(.+?\)/g, "$1");
}

export function parseInline(text: string): React.ReactNode[] {
  const nodes: React.ReactNode[] = [];
  // Match **bold**, `code`, and [text](url)
  const regex = /(\*\*(.+?)\*\*)|(`(.+?)`)|(\[(.+?)\]\((.+?)\))/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = regex.exec(text)) !== null) {
    // Text before match
    if (match.index > lastIndex) {
      nodes.push(text.slice(lastIndex, match.index));
    }

    if (match[1]) {
      // **bold** — recursively parse inner content for nested links
      nodes.push(
        <strong key={match.index} className="font-semibold text-bgDark">
          {parseInline(match[2])}
        </strong>
      );
    } else if (match[3]) {
      // `code`
      nodes.push(
        <code
          key={match.index}
          className="bg-gray-100 text-accentBlue px-1.5 py-0.5 rounded-xs text-sm font-mono"
        >
          {match[4]}
        </code>
      );
    } else if (match[5]) {
      // [text](url) — internal links stay in the tab so link equity and the
      // reading session flow through the site; external ones open a new tab.
      const href = match[7];
      const isInternal =
        href.startsWith("/") || href.startsWith("https://www.navegaid.com");
      nodes.push(
        <a
          key={match.index}
          href={href}
          className="text-accentBlue hover:underline"
          {...(!isInternal && { target: "_blank", rel: "noopener noreferrer" })}
        >
          {match[6]}
        </a>
      );
    }

    lastIndex = match.index + match[0].length;
  }

  // Remaining text
  if (lastIndex < text.length) {
    nodes.push(text.slice(lastIndex));
  }

  return nodes;
}

/**
 * `scanner` fills a standalone `[[sqa-scanner]]` block, so a post can place the
 * QA Scanner form where it fits the text. The parser stays free of i18n.
 */
export function parseMarkdownContent(
  content: string,
  { scanner = null }: { scanner?: React.ReactNode } = {}
): React.ReactNode[] {
  const blocks = content.split("\n\n").filter(Boolean);
  const slugCount: Record<string, number> = {};

  /** Get a deduplicated heading ID (must match extractHeadings logic). */
  function getHeadingId(rawText: string): string {
    const plain = stripInlineMarkdown(rawText);
    let id = slugify(plain);
    if (slugCount[id] !== undefined) {
      slugCount[id]++;
      id = `${id}-${slugCount[id]}`;
    } else {
      slugCount[id] = 0;
    }
    return id;
  }

  return blocks.map((block, index) => {
    if (block === "[[sqa-scanner]]") return scanner;

    // ## Heading 2
    if (block.startsWith("## ")) {
      const text = block.slice(3);
      return (
        <h2
          key={index}
          id={getHeadingId(text)}
          className="font-outfit text-[26px] sm:text-[32px] font-normal leading-[1.2] tracking-[-0.02em] text-bgDark mt-16 mb-6"
        >
          {parseInline(text)}
        </h2>
      );
    }

    // ### Heading 3
    if (block.startsWith("### ")) {
      const text = block.slice(4);
      return (
        <h3
          key={index}
          id={getHeadingId(text)}
          className="font-outfit text-[22px] sm:text-[26px] font-normal leading-[1.25] tracking-[-0.015em] text-bgDark mt-12 mb-4"
        >
          {parseInline(text)}
        </h3>
      );
    }

    // > Blockquote
    if (block.startsWith("> ")) {
      const text = block.slice(2);
      return (
        <blockquote
          key={index}
          className="border-l-2 border-bgDark pl-5 font-geist text-lg leading-relaxed text-bgDark my-8"
        >
          {parseInline(text)}
        </blockquote>
      );
    }

    // ![alt](src "caption") — a standalone figure
    const figure = block.match(/^!\[(.*?)\]\((\S+?)(?:\s+"(.+?)")?\)$/);
    if (figure) {
      const [, alt, src, caption] = figure;
      return (
        <figure key={index} className="my-10">
          {/* ponytail: intrinsic size unknown from markdown, so width/height 0 + sizes
              lets next/image pick the srcset; pass real dimensions if CLS shows up */}
          <Image
            src={src}
            alt={alt}
            width={0}
            height={0}
            sizes="(max-width: 1024px) 100vw, 768px"
            className="w-full h-auto rounded-xs"
          />
          {caption && (
            <figcaption className="font-geist text-sm text-textGray mt-3 text-center">
              {parseInline(caption)}
            </figcaption>
          )}
        </figure>
      );
    }

    const lines = block.split("\n");

    // | GFM | table | — header row, --- separator, then body rows
    if (
      lines.length >= 3 &&
      lines.every((line) => line.startsWith("|")) &&
      /^\|[\s:|-]+\|$/.test(lines[1])
    ) {
      const cells = (line: string) =>
        line.slice(1, -1).split("|").map((cell) => cell.trim());
      return (
        <div key={index} className="my-8 overflow-x-auto">
          <table className="w-full min-w-xl border-collapse text-left font-geist text-sm sm:text-base">
            <thead>
              <tr className="border-b-2 border-bgDark">
                {cells(lines[0]).map((cell, i) => (
                  <th
                    key={i}
                    scope="col"
                    className="font-outfit font-light text-bgDark py-3 pr-6 align-bottom"
                  >
                    {parseInline(cell)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {lines.slice(2).map((row, r) => (
                <tr key={r} className="border-b border-mfBorder">
                  {cells(row).map((cell, i) =>
                    i === 0 ? (
                      <th
                        key={i}
                        scope="row"
                        className="font-semibold text-bgDark py-3 pr-6 align-top"
                      >
                        {parseInline(cell)}
                      </th>
                    ) : (
                      <td key={i} className="text-textGray py-3 pr-6 align-top leading-relaxed">
                        {parseInline(cell)}
                      </td>
                    )
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );
    }

    // Unordered list (all lines start with - )
    if (lines.every((line) => line.startsWith("- ") || line.startsWith("* "))) {
      return (
        <ul
          key={index}
          className="list-disc pl-6 space-y-2 marker:text-textGray text-bgDark/85 font-geist text-base sm:text-lg leading-relaxed mb-7 sm:leading-[1.65]"
        >
          {lines.map((line, i) => (
            <li key={i}>{parseInline(line.replace(/^[-*]\s/, ""))}</li>
          ))}
        </ul>
      );
    }

    // Ordered list (all lines start with number. )
    if (lines.every((line) => /^\d+\.\s/.test(line))) {
      return (
        <ol
          key={index}
          className="list-decimal pl-6 space-y-2 marker:text-textGray text-bgDark/85 font-geist text-base sm:text-lg leading-relaxed mb-7 sm:leading-[1.65]"
        >
          {lines.map((line, i) => (
            <li key={i}>{parseInline(line.replace(/^\d+\.\s/, ""))}</li>
          ))}
        </ol>
      );
    }

    // Default paragraph
    return (
      <p
        key={index}
        className="font-geist text-base sm:text-lg leading-relaxed text-bgDark/85 mb-7 sm:leading-[1.65]"
      >
        {parseInline(block)}
      </p>
    );
  });
}
