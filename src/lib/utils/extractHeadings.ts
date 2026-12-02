import { slugify } from "./parseMarkdown";

export interface Heading {
  id: string;
  text: string;
  level: 2 | 3;
}

/**
 * Strip inline markdown formatting to get plain text.
 * Handles **bold**, `code`, and [link](url).
 */
function stripInlineMarkdown(text: string): string {
  return text
    .replace(/\*\*(.+?)\*\*/g, "$1")
    .replace(/`(.+?)`/g, "$1")
    .replace(/\[(.+?)\]\(.+?\)/g, "$1");
}

/** Question/answer pairs under a post's FAQ heading, for FAQPage schema. */
export function extractFaq(content: string): { question: string; answer: string }[] {
  const blocks = content.split("\n\n");
  const start = blocks.findIndex((block) =>
    /^## (Frequently asked questions|FAQ|Häufig gestellte Fragen)/i.test(block)
  );
  if (start === -1) return [];

  const faq: { question: string; answer: string }[] = [];
  for (let i = start + 1; i < blocks.length - 1 && !blocks[i].startsWith("## "); i++) {
    if (blocks[i].startsWith("### ") && !blocks[i + 1].startsWith("#")) {
      faq.push({
        question: stripInlineMarkdown(blocks[i].slice(4)),
        answer: stripInlineMarkdown(blocks[i + 1]),
      });
    }
  }
  return faq;
}

export function extractHeadings(content: string): Heading[] {
  const slugCount: Record<string, number> = {};

  return content
    .split("\n\n")
    .filter((block) => block.startsWith("## ") || block.startsWith("### "))
    .map((block) => {
      const level: 2 | 3 = block.startsWith("### ") ? 3 : 2;
      const rawText = block.replace(/^#{2,3}\s+/, "");
      const text = stripInlineMarkdown(rawText);

      let id = slugify(text);
      // Deduplicate: first occurrence gets plain id, subsequent get -1, -2, etc.
      if (slugCount[id] !== undefined) {
        slugCount[id]++;
        id = `${id}-${slugCount[id]}`;
      } else {
        slugCount[id] = 0;
      }

      return { id, text, level };
    });
}
