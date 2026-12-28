"use client";

import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Check, ChevronDown, Copy, FileText, Link as LinkIcon, Mail, Share2, Sparkles } from "lucide-react";
import { Linkedin } from "@/components/shared/BrandIcons";

interface ShareButtonsProps {
  slug: string;
  /** The article as Markdown, for "Copy as .md". */
  markdown: string;
}

function XIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
      <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
    </svg>
  );
}

function FacebookIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
      <path d="M9.101 23.691v-7.98H6.627v-3.667h2.474v-1.58c0-4.085 1.848-5.978 5.858-5.978.401 0 1.09.07 1.373.14v3.324c-.149-.016-.408-.024-.601-.024-1.701 0-2.36.646-2.36 2.327v1.79h3.37l-.58 3.668h-2.79v8.142C19.395 22.865 24 18.07 24 12.203 24 5.774 18.627.4 12.198.4S.395 5.774.395 12.203c0 5.006 3.345 9.227 7.93 10.58.266.063.546.095.776.908z" />
    </svg>
  );
}

const itemClass =
  "flex w-full items-center gap-2 rounded-xs px-2 py-1.5 text-left font-geist text-sm text-bgDark outline-none transition-colors hover:bg-gray-100 focus-visible:bg-gray-100";

/** A bordered button that opens a small menu below it; Escape or a click outside closes it. */
function ToolMenu({ icon, label, children }: { icon: ReactNode; label: string; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const menuId = useId();

  useEffect(() => {
    if (!open) return;
    const onPointer = (e: PointerEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
        rootRef.current?.querySelector<HTMLButtonElement>("button")?.focus();
      }
    };
    document.addEventListener("pointerdown", onPointer);
    document.addEventListener("keydown", onKey);
    // Move focus into the menu so keyboard users land on the first item.
    rootRef.current?.querySelector<HTMLElement>('[role="menuitem"]')?.focus();
    return () => {
      document.removeEventListener("pointerdown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div ref={rootRef} className="relative">
      <button
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? menuId : undefined}
        onClick={() => setOpen((v) => !v)}
        className="inline-flex h-9 items-center gap-1.5 rounded-xs border border-gray-200 bg-white px-2.5 font-geist text-sm font-medium text-bgDark transition-colors hover:bg-gray-50 aria-expanded:bg-gray-100 sm:h-8"
      >
        {icon}
        <span>{label}</span>
        <ChevronDown
          className={`h-3.5 w-3.5 text-textGray transition-transform duration-200 ${open ? "rotate-180" : ""}`}
          aria-hidden
        />
      </button>
      {open && (
        <div
          id={menuId}
          role="menu"
          // Closes after a choice; links open in a new tab, so the page stays put.
          // Left-anchored on phones, where the buttons wrap to the left edge; right-anchored beside the breadcrumb.
          onClick={(e) => {
            if ((e.target as HTMLElement).closest('[role="menuitem"]')) setOpen(false);
          }}
          className="absolute left-0 top-[calc(100%+0.25rem)] z-50 min-w-44 origin-top-left animate-in fade-in-0 zoom-in-95 rounded-xs bg-white p-1 shadow-[0_8px_24px_-8px_rgba(24,24,27,0.18)] ring-1 ring-black/10 sm:left-auto sm:right-0 sm:origin-top-right"
        >
          {children}
        </div>
      )}
    </div>
  );
}

function MenuLink({ href, icon, children }: { href: string; icon: ReactNode; children: ReactNode }) {
  return (
    <a role="menuitem" href={href} target="_blank" rel="noopener noreferrer" className={itemClass}>
      {icon}
      {children}
    </a>
  );
}

/** Article tools beside the breadcrumb: Copy Page, Share and Ask AI menus. */
export default function ShareButtons({ slug, markdown }: ShareButtonsProps) {
  const t = useTranslations("BlogPost");
  const tPage = useTranslations("BlogPage");
  const locale = useLocale();
  const [copied, setCopied] = useState<"link" | "md" | null>(null);

  const title = tPage(`posts.${slug}.title`);
  // The canonical address, so a copy from a preview or localhost still shares the live page.
  const url = `https://www.navegaid.com/${locale}/blog/${slug}`;
  const enc = encodeURIComponent;
  const aiPrompt = enc(t("askAiPrompt", { url }));

  const copy = async (text: string, kind: "link" | "md") => {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      // Older browsers or non-HTTPS: copy through a hidden textarea instead.
      const area = document.createElement("textarea");
      area.value = text;
      document.body.appendChild(area);
      area.select();
      document.execCommand("copy");
      document.body.removeChild(area);
    }
    setCopied(kind);
    setTimeout(() => setCopied(null), 2000);
  };

  const icon = "h-4 w-4 shrink-0 text-textGray";

  return (
    <div className="flex flex-wrap items-center gap-1.5">
      <span aria-live="polite" className="sr-only">
        {copied ? t("linkCopied") : ""}
      </span>

      <ToolMenu icon={<Copy className="h-4 w-4" aria-hidden />} label={t("copyPage")}>
        <button type="button" role="menuitem" className={itemClass} onClick={() => copy(url, "link")}>
          {copied === "link" ? <Check className={`${icon} text-accentBlue`} aria-hidden /> : <LinkIcon className={icon} aria-hidden />}
          {copied === "link" ? t("linkCopied") : t("copyLink")}
        </button>
        <button
          type="button"
          role="menuitem"
          className={itemClass}
          onClick={() => copy(`# ${title}\n\n${markdown}\n\nSource: ${url}\n`, "md")}
        >
          {copied === "md" ? <Check className={`${icon} text-accentBlue`} aria-hidden /> : <FileText className={icon} aria-hidden />}
          {copied === "md" ? t("linkCopied") : t("copyMarkdown")}
        </button>
      </ToolMenu>

      <ToolMenu icon={<Share2 className="h-4 w-4" aria-hidden />} label={t("share")}>
        <MenuLink
          href={`https://www.linkedin.com/sharing/share-offsite/?url=${enc(url)}`}
          icon={<Linkedin className={icon} />}
        >
          LinkedIn
        </MenuLink>
        <MenuLink href={`https://x.com/intent/post?text=${enc(title)}&url=${enc(url)}`} icon={<XIcon className={icon} />}>
          X
        </MenuLink>
        <MenuLink href={`https://www.facebook.com/sharer/sharer.php?u=${enc(url)}`} icon={<FacebookIcon className={icon} />}>
          Facebook
        </MenuLink>
        <a role="menuitem" href={`mailto:?subject=${enc(title)}&body=${enc(`${title}\n\n${url}`)}`} className={itemClass}>
          <Mail className={icon} aria-hidden />
          {t("email")}
        </a>
      </ToolMenu>

      <ToolMenu icon={<Sparkles className="h-4 w-4" aria-hidden />} label={t("askAi")}>
        <MenuLink href={`https://chatgpt.com/?q=${aiPrompt}`} icon={<Sparkles className={icon} aria-hidden />}>
          ChatGPT
        </MenuLink>
        <MenuLink href={`https://claude.ai/new?q=${aiPrompt}`} icon={<Sparkles className={icon} aria-hidden />}>
          Claude
        </MenuLink>
        <MenuLink href={`https://www.perplexity.ai/search/?q=${aiPrompt}`} icon={<Sparkles className={icon} aria-hidden />}>
          Perplexity
        </MenuLink>
        <MenuLink href={`https://www.google.com/search?q=${aiPrompt}&udm=50`} icon={<Sparkles className={icon} aria-hidden />}>
          Google AI
        </MenuLink>
        <MenuLink href={`https://grok.com/?q=${aiPrompt}`} icon={<Sparkles className={icon} aria-hidden />}>
          Grok
        </MenuLink>
      </ToolMenu>
    </div>
  );
}
