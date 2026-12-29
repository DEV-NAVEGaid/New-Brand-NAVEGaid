"use client";

import { parseInline } from "@/lib/utils/parseMarkdown";
import { useCurrency } from "./useCurrency";

/** A text with euro prices ("€235", "from €350 a month"), shown in the visitor's currency. */
export function Price({ children }: { children: string }) {
  return <>{useCurrency().convert(children)}</>;
}

/** The same for copy with inline Markdown, such as FAQ answers. */
export function PriceCopy({ children }: { children: string }) {
  return <>{parseInline(useCurrency().convert(children))}</>;
}
