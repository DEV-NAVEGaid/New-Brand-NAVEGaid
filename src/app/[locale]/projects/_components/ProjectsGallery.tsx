"use client";

import { useCallback, useEffect, useMemo, useState, type ButtonHTMLAttributes } from "react";
import Image from "next/image";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import { ArrowLeft, ArrowRight, ArrowUpRight, Eye, Monitor, Smartphone, X } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { cn } from "@/lib/utils/cn";
import {
  coverSrc,
  projectCategories,
  shotSrc,
  type ProjectCase,
  type ProjectCategory,
  type ShotDevice,
  type ShotKind,
} from "@/lib/data/projectCases";
import { builtDe } from "@/lib/data/projectCasesDe";

// "What we built" in the page language; English when no translation exists.
function useBuilt(project: ProjectCase) {
  const locale = useLocale();
  return (locale === "de" && builtDe[project.slug]) || project.built;
}

type Filter = ProjectCategory | "all";

export default function ProjectsGallery({ projects }: { projects: ProjectCase[] }) {
  const t = useTranslations("ProjectsPage");
  const [filter, setFilter] = useState<Filter>("all");
  const [openSlug, setOpenSlug] = useState<string | null>(null);

  // ?project=<slug> (the home page's "See how it's done") opens that project straight away.
  useEffect(() => {
    const slug = new URLSearchParams(window.location.search).get("project");
    if (slug && projects.some((p) => p.slug === slug)) setOpenSlug(slug);
  }, [projects]);

  const counts = useMemo(() => {
    const c = new Map<ProjectCategory, number>();
    for (const p of projects) c.set(p.category, (c.get(p.category) ?? 0) + 1);
    return c;
  }, [projects]);

  const visible = useMemo(
    () => (filter === "all" ? projects : projects.filter((p) => p.category === filter)),
    [projects, filter],
  );

  // Prev/next walk the list the visitor is looking at (the current filter).
  const index = openSlug ? visible.findIndex((p) => p.slug === openSlug) : -1;
  const current = index >= 0 ? visible[index] : null;
  const step = useCallback(
    (dir: 1 | -1) => {
      if (index < 0) return;
      setOpenSlug(visible[(index + dir + visible.length) % visible.length].slug);
    },
    [index, visible],
  );

  return (
    <>
      {/* Industry filter */}
      <div
        role="group"
        aria-label={t("filterLabel")}
        className="-mx-6 mb-10 flex gap-2 overflow-x-auto px-6 pb-1 sm:mx-0 sm:flex-wrap sm:px-0 md:mb-14"
      >
        <FilterPill active={filter === "all"} onClick={() => setFilter("all")} label={t("all")} count={projects.length} />
        {projectCategories
          .filter((c) => counts.has(c))
          .map((c) => (
            <FilterPill
              key={c}
              active={filter === c}
              onClick={() => setFilter(c)}
              label={t(`categories.${c}`)}
              count={counts.get(c) ?? 0}
            />
          ))}
      </div>

      <p className="mb-6 font-geist text-sm text-neutral-500" aria-live="polite">
        {t("count", { count: visible.length })}
      </p>

      <ul className="grid gap-x-6 gap-y-12 sm:grid-cols-2 lg:grid-cols-3 lg:gap-x-8 lg:gap-y-16">
        {visible.map((project, i) => (
          <li key={project.slug}>
            <ProjectCard project={project} priority={i < 3} onOpen={() => setOpenSlug(project.slug)} />
          </li>
        ))}
      </ul>

      <QuickView
        project={current}
        position={index + 1}
        total={visible.length}
        onClose={() => setOpenSlug(null)}
        onStep={step}
      />
    </>
  );
}

function FilterPill({
  active,
  onClick,
  label,
  count,
}: {
  active: boolean;
  onClick: () => void;
  label: string;
  count: number;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={cn(
        "inline-flex shrink-0 items-center gap-2 rounded-xs border px-4 py-2 font-geist text-sm transition-colors",
        active
          ? "border-[#111] bg-[#111] text-white"
          : "border-neutral-200 bg-white text-neutral-700 hover:border-neutral-400",
      )}
    >
      {label}
      <span className={cn("font-geist-mono text-[11px]", active ? "text-white/60" : "text-neutral-400")}>
        {String(count).padStart(2, "0")}
      </span>
    </button>
  );
}

function ProjectCard({
  project,
  priority,
  onOpen,
}: {
  project: ProjectCase;
  priority: boolean;
  onOpen: () => void;
}) {
  const t = useTranslations("ProjectsPage");
  const built = useBuilt(project);
  return (
    <button
      type="button"
      onClick={onOpen}
      aria-label={t("quickViewOf", { client: project.client })}
      className="group block w-full text-left focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#111]"
    >
      <div className="relative aspect-4/3 overflow-hidden rounded-xs bg-neutral-100 ring-1 ring-black/5">
        {project.cover ? (
          <Image
            src={coverSrc(project.slug)}
            alt=""
            fill
            sizes="(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw"
            priority={priority}
            className="object-cover object-top transition-transform duration-700 ease-out group-hover:scale-[1.03]"
          />
        ) : (
          <span className="absolute inset-0 grid place-items-center font-geist text-sm text-neutral-400">
            {t("noScreenshot")}
          </span>
        )}
        <span className="absolute inset-x-0 bottom-0 h-1/3 bg-linear-to-t from-black/35 to-transparent opacity-0 transition-opacity duration-300 group-hover:opacity-100" />
        {/* Always shown on touch screens, on hover elsewhere */}
        <span className="absolute bottom-3 left-1/2 inline-flex -translate-x-1/2 items-center gap-2 rounded-xs bg-white px-4 py-2 font-geist text-sm font-medium text-[#111] shadow-lg transition-all duration-300 [@media(hover:hover)]:translate-y-2 [@media(hover:hover)]:opacity-0 [@media(hover:hover)]:group-hover:translate-y-0 [@media(hover:hover)]:group-hover:opacity-100 [@media(hover:hover)]:group-focus-visible:translate-y-0 [@media(hover:hover)]:group-focus-visible:opacity-100">
          <Eye className="size-4" aria-hidden="true" />
          {t("quickView")}
        </span>
      </div>

      <div className="mt-4 flex items-center justify-between gap-3">
        <h2 className="font-outfit text-lg font-medium text-[#111]">{project.client}</h2>
        <span className="shrink-0 rounded-xs border border-neutral-200 px-2 py-0.5 font-geist text-[11px] font-medium uppercase tracking-wide text-neutral-600">
          {t(`categories.${project.category}`)}
        </span>
      </div>
      {built[0] ? (
        <p className="mt-2 line-clamp-2 font-geist text-[15px] leading-snug text-neutral-600">{built[0]}</p>
      ) : (
        <p className="mt-2 font-geist text-[15px] text-neutral-500">{project.domain}</p>
      )}
    </button>
  );
}

const KIND_ORDER: ShotKind[] = ["home", "collection", "product"];

function QuickView({
  project,
  position,
  total,
  onClose,
  onStep,
}: {
  project: ProjectCase | null;
  position: number;
  total: number;
  onClose: () => void;
  onStep: (dir: 1 | -1) => void;
}) {
  const t = useTranslations("ProjectsPage");
  const open = project !== null;

  // Lenis drives the page scroll and ignores Radix's scroll lock: pause it while open.
  useEffect(() => {
    const lenis = window.lenisInstance;
    if (!lenis) return;
    if (open) lenis.stop();
    else lenis.start();
    return () => lenis.start();
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "ArrowRight") onStep(1);
      if (e.key === "ArrowLeft") onStep(-1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onStep]);

  return (
    <DialogPrimitive.Root open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="fixed inset-0 z-[100] bg-black/55 backdrop-blur-[2px] data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:animate-in data-[state=open]:fade-in-0" />
        {/* The content is the scroll container; the white window sits inside it, so the
            whole sheet scrolls like a page and a click on the margin closes it. */}
        <DialogPrimitive.Content
          data-lenis-prevent
          aria-describedby={undefined}
          onPointerDown={(e) => e.target === e.currentTarget && onClose()}
          className="fixed inset-0 z-[100] overflow-y-auto overscroll-contain px-3 py-3 outline-none sm:px-6 sm:py-6 lg:px-10 lg:py-12 data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=closed]:slide-out-to-bottom-12 data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:slide-in-from-bottom-24 data-[state=open]:duration-500"
        >
          {project && (
            <div className="mx-auto max-w-6xl overflow-clip rounded-xs bg-white text-[#111] shadow-2xl">
              {/* Toolbar */}
              <div className="sticky top-0 z-10 flex items-center justify-between gap-3 border-b border-neutral-100 bg-white/90 px-4 py-3 backdrop-blur sm:px-6">
                <span className="font-geist-mono text-xs uppercase tracking-wide text-neutral-500">
                  {t("position", { current: String(position).padStart(2, "0"), total: String(total).padStart(2, "0") })}
                </span>
                <div className="flex items-center gap-2">
                  <IconButton label={t("prev")} onClick={() => onStep(-1)} disabled={total < 2}>
                    <ArrowLeft className="size-4" />
                  </IconButton>
                  <IconButton label={t("next")} onClick={() => onStep(1)} disabled={total < 2}>
                    <ArrowRight className="size-4" />
                  </IconButton>
                  <DialogPrimitive.Close asChild>
                    <IconButton label={t("close")} dark>
                      <X className="size-4" />
                    </IconButton>
                  </DialogPrimitive.Close>
                </div>
              </div>

              <ProjectDetail key={project.slug} project={project} />
            </div>
          )}
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}

function ProjectDetail({ project }: { project: ProjectCase }) {
  const t = useTranslations("ProjectsPage");
  const built = useBuilt(project);
  const devices = (["desktop", "mobile"] as ShotDevice[]).filter((d) => project.shots.some((s) => s.device === d));
  const [device, setDevice] = useState<ShotDevice>(devices[0] ?? "desktop");
  const kinds = KIND_ORDER.filter((k) => project.shots.some((s) => s.device === device && s.kind === k));
  const [kind, setKind] = useState<ShotKind>(kinds[0] ?? "home");
  const activeKind = kinds.includes(kind) ? kind : kinds[0];
  const shot = project.shots.find((s) => s.device === device && s.kind === activeKind);

  const specs = [
    { label: t("industry"), value: t(`categories.${project.category}`) },
    project.platform && { label: t("platform"), value: project.platform },
    project.theme && { label: t("theme"), value: project.theme },
  ].filter(Boolean) as { label: string; value: string }[];

  return (
    <div className="grid gap-10 p-4 sm:p-6 lg:grid-cols-[minmax(0,1fr)_340px] lg:gap-12 lg:p-10">
      {/* Title block (first on phones, right column on desktop) */}
      <div className="lg:col-start-2 lg:row-start-1">
        <p className="font-geist text-xs uppercase tracking-[0.14em] text-neutral-500">{t(`categories.${project.category}`)}</p>
        <DialogPrimitive.Title className="mt-3 font-geist text-3xl font-medium tracking-[-0.02em] sm:text-4xl">
          {project.client}
        </DialogPrimitive.Title>

        <dl className="mt-6 divide-y divide-neutral-100 border-y border-neutral-100">
          {specs.map((s) => (
            <div key={s.label} className="flex justify-between gap-4 py-2.5 font-geist text-sm">
              <dt className="text-neutral-500">{s.label}</dt>
              <dd className="text-right text-[#111]">{s.value}</dd>
            </div>
          ))}
        </dl>

        {built.length > 0 && (
          <section className="mt-8">
            <h3 className="font-outfit text-sm font-medium uppercase tracking-wide text-neutral-500">{t("whatWeBuilt")}</h3>
            <ul className="mt-4 space-y-3">
              {built.map((b) => (
                <li key={b} className="flex gap-3 font-geist text-[15px] leading-relaxed text-neutral-800">
                  <span aria-hidden="true" className="mt-2.5 size-1.5 shrink-0 rounded-full bg-accentBlue" />
                  {b}
                </li>
              ))}
            </ul>
          </section>
        )}

        <a
          href={project.url}
          target="_blank"
          rel="noopener noreferrer"
          className="mt-8 inline-flex w-full items-center justify-between gap-3 rounded-xs bg-[#111] px-5 py-3.5 font-geist text-sm font-medium text-white transition-colors hover:bg-black"
        >
          {t("visit", { domain: project.domain })}
          <ArrowUpRight className="size-4" aria-hidden="true" />
        </a>
      </div>

      {/* Screenshot viewer */}
      <div className="min-w-0 lg:col-start-1 lg:row-start-1">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-1.5" role="tablist">
            {kinds.map((k) => (
              <button
                key={k}
                type="button"
                role="tab"
                aria-selected={k === activeKind}
                onClick={() => setKind(k)}
                className={cn(
                  "rounded-xs px-3.5 py-1.5 font-geist text-sm transition-colors",
                  k === activeKind ? "bg-[#111] text-white" : "bg-neutral-100 text-neutral-700 hover:bg-neutral-200",
                )}
              >
                {t(`pages.${k}`)}
              </button>
            ))}
          </div>
          {devices.length > 1 && (
            <div className="flex rounded-xs bg-neutral-100 p-1">
              {devices.map((d) => {
                const Icon = d === "desktop" ? Monitor : Smartphone;
                return (
                  <button
                    key={d}
                    type="button"
                    aria-pressed={d === device}
                    onClick={() => setDevice(d)}
                    className={cn(
                      "inline-flex items-center gap-1.5 rounded-xs px-3 py-1 font-geist text-xs transition-colors",
                      d === device ? "bg-white text-[#111] shadow-sm" : "text-neutral-500 hover:text-[#111]",
                    )}
                  >
                    <Icon className="size-3.5" aria-hidden="true" />
                    {t(d)}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {shot ? (
          device === "desktop" ? (
            <figure className="overflow-hidden rounded-xs border border-neutral-200 bg-neutral-50">
              <div aria-hidden="true" className="flex items-center gap-1.5 border-b border-neutral-200 bg-white px-3 py-2">
                <i className="size-2.5 rounded-full bg-neutral-200" />
                <i className="size-2.5 rounded-full bg-neutral-200" />
                <i className="size-2.5 rounded-full bg-neutral-200" />
                <span className="ml-3 truncate rounded-xs bg-neutral-100 px-3 py-0.5 font-geist text-xs text-neutral-500">
                  {project.domain}
                </span>
              </div>
              <div data-lenis-prevent className="max-h-[70vh] overflow-y-auto overscroll-contain">
                <Image
                  key={shotSrc(project.slug, shot)}
                  src={shotSrc(project.slug, shot)}
                  alt={`${project.client}: ${t(`pages.${shot.kind}`)}`}
                  width={1200}
                  height={1200}
                  sizes="(min-width: 1024px) 760px, 100vw"
                  className="h-auto w-full"
                />
              </div>
              <figcaption className="sr-only">{t("scrollHint")}</figcaption>
            </figure>
          ) : (
            <figure className="flex justify-center rounded-xs bg-neutral-100 py-8">
              <div className="w-[260px] overflow-hidden rounded-xs border-[6px] border-[#111] bg-white shadow-xl">
                <div data-lenis-prevent className="max-h-[540px] overflow-y-auto overscroll-contain">
                  <Image
                    key={shotSrc(project.slug, shot)}
                    src={shotSrc(project.slug, shot)}
                    alt={`${project.client}: ${t(`pages.${shot.kind}`)} (${t("mobile")})`}
                    width={520}
                    height={1126}
                    sizes="260px"
                    className="h-auto w-full"
                  />
                </div>
              </div>
            </figure>
          )
        ) : (
          <div className="grid aspect-video place-items-center rounded-xs bg-neutral-100 font-geist text-sm text-neutral-400">
            {t("noScreenshot")}
          </div>
        )}
      </div>
    </div>
  );
}

function IconButton({
  label,
  children,
  dark,
  ...rest
}: { label: string; dark?: boolean } & ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      {...rest}
      className={cn(
        "grid size-9 place-items-center rounded-full transition-colors disabled:opacity-30",
        dark ? "bg-[#111] text-white hover:bg-black" : "bg-neutral-100 text-[#111] hover:bg-neutral-200",
      )}
    >
      {children}
    </button>
  );
}
