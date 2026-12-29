"use client";

import { useRef, type CSSProperties } from "react";
import { Bot, Search, ShoppingBag, type LucideIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useGSAP } from "@gsap/react";
import styles from "./ProblemPosition.module.css";

gsap.registerPlugin(ScrollTrigger, useGSAP);

/*
 * Coordinates: `d` is the desktop stage (viewBox 1000×800, aspect 5/4),
 * `m` the phone stage (viewBox 1000×1000, square). Nodes use the same points as percentages.
 */
type P = [number, number];
type Spot = { d: P; m: P };

const YOU: Spot = { d: [500, 400], m: [500, 500] };
const ME: Spot = { d: [110, 400], m: [500, 88] };
const HUB: Spot = { d: [430, 400], m: [500, 376] };

const VENDORS = [
  { key: "theme", d: [330, 110], m: [270, 136] },
  { key: "apps", d: [670, 110], m: [730, 136] },
  { key: "seo", d: [165, 400], m: [120, 500] },
  { key: "migration", d: [835, 400], m: [880, 500] },
  { key: "design", d: [330, 690], m: [270, 864] },
  { key: "automation", d: [670, 690], m: [730, 864] },
] as const satisfies readonly (Spot & { key: string })[];

// AI agents first (AI-first positioning): the automate pillar takes the top/left slot.
const PILLARS: (Spot & { key: "build" | "grow" | "automate"; icon: LucideIcon; color: string })[] = [
  { key: "automate", d: [790, 110], m: [120, 832], icon: Bot, color: "#2f9e6e" },
  { key: "build", d: [790, 400], m: [455, 850], icon: ShoppingBag, color: "#5162e8" },
  { key: "grow", d: [790, 690], m: [850, 832], icon: Search, color: "#e8553f" },
];

/* A dot that runs along a wire once per cycle, visible only between `a` and `b` (0..1 of the cycle). */
type Run = { rev?: boolean; dur: number; a: number; b: number };
// Problem: one hurried dot per spoke, all out of step with each other.
const CHAOS: Run[] = [
  { dur: 2.6, a: 0.1, b: 0.55 },
  { rev: true, dur: 3.7, a: 0.55, b: 0.85 },
  { dur: 3.1, a: 0.3, b: 0.7 },
  { dur: 4.3, a: 0.05, b: 0.3 },
  { rev: true, dur: 2.9, a: 0.6, b: 0.95 },
  { dur: 3.4, a: 0.2, b: 0.7 },
];
// Position: two unhurried dots per wire, one each way.
const CALM: Run[][] = [
  [{ dur: 4.6, a: 0.05, b: 0.35 }, { rev: true, dur: 5.9, a: 0.5, b: 0.78 }],
  [{ dur: 4.1, a: 0.35, b: 0.67 }, { rev: true, dur: 6.3, a: 0.72, b: 0.97 }],
  [{ dur: 5.2, a: 0.15, b: 0.45 }, { rev: true, dur: 4.8, a: 0.6, b: 0.9 }],
  [{ dur: 3.7, a: 0.45, b: 0.8 }, { rev: true, dur: 5.6, a: 0.05, b: 0.33 }],
];

const pct = (v: number, of: number) => `${(v / of) * 100}%`;
/** CSS variables that place a node (and the point it travels to as --k goes 0 → 1). */
function place(at: Spot, to?: Spot): CSSProperties {
  return {
    "--x": pct(at.m[0], 1000),
    "--y": pct(at.m[1], 1000),
    "--xm": pct(at.d[0], 1000),
    "--ym": pct(at.d[1], 800),
    ...(to && {
      "--tx": pct(to.m[0], 1000),
      "--ty": pct(to.m[1], 1000),
      "--txm": pct(to.d[0], 1000),
      "--tym": pct(to.d[1], 800),
    }),
  } as CSSProperties;
}
/** A quarter of the way from `p` toward `c`: where a vendor drifts to as it fades out. */
const toward = (p: Spot, c: Spot): Spot => ({
  d: [p.d[0] + (c.d[0] - p.d[0]) * 0.25, p.d[1] + (c.d[1] - p.d[1]) * 0.25],
  m: [p.m[0] + (c.m[0] - p.m[0]) * 0.25, p.m[1] + (c.m[1] - p.m[1]) * 0.25],
});

/* ------------------------------------ svg wires ------------------------------------ */

function Dot({ from, to, run, r }: { from: P; to: P; run: Run; r: number }) {
  const [s, e] = run.rev ? [to, from] : [from, to];
  const kt = `0;${run.a};${run.b};1`;
  const fade = 0.04;
  return (
    <circle r={r} opacity={0} fill="#111111">
      <animateMotion
        path={`M ${s[0]} ${s[1]} L ${e[0]} ${e[1]}`}
        dur={`${run.dur}s`}
        repeatCount="indefinite"
        calcMode="linear"
        keyPoints="0;0;1;1"
        keyTimes={kt}
      />
      <animate
        attributeName="opacity"
        dur={`${run.dur}s`}
        repeatCount="indefinite"
        values="0;0;1;1;0;0"
        keyTimes={`0;${run.a};${run.a + fade};${run.b - fade};${run.b};1`}
      />
    </circle>
  );
}

type Wire = { from: P; to: P; runs: Run[]; attr: string };

function Wires({ wires, view, flow, className }: { wires: Wire[]; view: "d" | "m"; flow: string; className: string }) {
  const r = view === "d" ? 5 : 8;
  return (
    <svg
      aria-hidden
      viewBox={view === "d" ? "0 0 1000 800" : "0 0 1000 1000"}
      className={`absolute inset-0 size-full overflow-visible text-[#b8b8b8] ${className}`}
    >
      {wires.map((w, i) => (
        <g key={i} data-pp={w.attr} style={w.attr === "wire" ? { opacity: 0 } : undefined}>
          <line
            x1={w.from[0]}
            y1={w.from[1]}
            x2={w.to[0]}
            y2={w.to[1]}
            stroke="currentColor"
            vectorEffect="non-scaling-stroke"
            className={`${styles.wire} ${flow}`}
          />
          <g className={styles.dots}>
            {w.runs.map((run, j) => (
              <Dot key={j} from={w.from} to={w.to} run={run} r={r} />
            ))}
          </g>
        </g>
      ))}
    </svg>
  );
}

function BothWires({ build, flow }: { build: (v: "d" | "m") => Wire[]; flow: string }) {
  return (
    <>
      <Wires wires={build("m")} view="m" flow={flow} className="md:hidden" />
      <Wires wires={build("d")} view="d" flow={flow} className="hidden md:block" />
    </>
  );
}

/* -------------------------------------- copy --------------------------------------- */

const SCRAMBLE = "ABCDEFGHIJKLMNOPQRSTUVWXYZ/_-";

/** Eyebrow, two-line heading (muted line, then strong line) and intro, revealed word by word. */
function Copy({
  id,
  eyebrow,
  lead,
  strong,
  body,
  hidden,
}: {
  id: string;
  eyebrow: string;
  lead: string;
  strong: string;
  body: string;
  hidden?: boolean;
}) {
  const words = (line: string, n: number) =>
    line.split(" ").map((w, i) => (
      <span key={`${n}-${i}`}>
        <span className={styles.word} style={{ "--line": n } as CSSProperties}>
          <span>{w}</span>
        </span>{" "}
      </span>
    ));
  return (
    <div data-pp={id} className="col-start-1 row-start-1 max-w-[640px]" style={hidden ? { opacity: 0 } : undefined}>
      <p data-pp-label={eyebrow} className="section-eyebrow font-geist-mono font-medium uppercase text-eyebrow">
        {eyebrow}
      </p>
      <h2 data-pp-title className="section-title mt-3 tracking-[-0.035em]">
        <span className="block text-titleInk/45">{words(lead, 0)}</span>
        <span className="block text-titleInk">{words(strong, 1)}</span>
      </h2>
      <p
        className="section-desc mt-4 font-outfit font-normal tracking-[-0.01em] text-[#6b6b6b] md:mt-6"
      >
        {body}
      </p>
    </div>
  );
}

/** Reveal a Copy block: words slide up and the eyebrow scrambles into place. */
function reveal(block: Element | null, on: boolean) {
  if (!block) return;
  const title = block.querySelector("[data-pp-title]");
  if (!title) return;
  if (title.classList.contains(styles.revealed) === on) return;
  title.classList.toggle(styles.revealed, on);
  const label = block.querySelector<HTMLElement>("[data-pp-label]");
  if (!on || !label || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const text = label.dataset.ppLabel ?? "";
  const start = performance.now();
  const step = (now: number) => {
    const t = Math.min(1, (now - start) / 600);
    const done = Math.floor(t * text.length);
    label.textContent = text
      .split("")
      .map((ch, i) => (i < done || ch === " " ? ch : SCRAMBLE[Math.floor(Math.random() * SCRAMBLE.length)]))
      .join("");
    if (t < 1) requestAnimationFrame(step);
    else label.textContent = text;
  };
  requestAnimationFrame(step);
}

/* -------------------------------------- scene -------------------------------------- */

const nodeBox =
  "rounded-xs bg-[#efefef] font-outfit leading-tight tracking-[-0.01em] text-[#1a1a1a] px-2.5 py-1.5 md:px-4 md:py-3";
const nodeText = { fontSize: "clamp(13px, 1.3vw, 19px)" };

/**
 * "The problem" turning into "Our position" in one pinned scene. As the visitor scrolls, the
 * vendors around "You" fade and drift inwards, "You" slides aside, and NAVEGaid with its three
 * pillars builds in; the timeline is scrubbed by scroll, like the reference.
 */
export default function ProblemPosition() {
  const t = useTranslations("ProblemPosition");
  const root = useRef<HTMLElement>(null);

  useGSAP(
    () => {
      const q = gsap.utils.selector(root);
      const [problemCopy] = q('[data-pp="problem-copy"]');
      const [positionCopy] = q('[data-pp="position-copy"]');

      // Problem heading plays as the section comes into view.
      ScrollTrigger.create({
        trigger: root.current,
        start: "top 70%",
        once: true,
        onEnter: () => reveal(problemCopy, true),
      });

      const tl = gsap.timeline({
        defaults: { ease: "none" },
        scrollTrigger: {
          trigger: root.current,
          start: "top top",
          end: "bottom bottom",
          scrub: 0.8,
          onUpdate: (self) => {
            if (self.progress > 0.46) reveal(positionCopy, true);
            else if (self.progress < 0.4) reveal(positionCopy, false);
          },
        },
      });

      // 1. The problem breaks up: copy rises away, spokes fade, vendors drift in and vanish.
      tl.to(problemCopy, { opacity: 0, y: -48, duration: 0.22 }, 0.15)
        .to(q('[data-pp="spoke"]'), { opacity: 0, duration: 0.18 }, 0.15)
        // Outer boxes carry position (--k) and opacity; transforms go on the inner card so they
        // never touch the outer box's centring.
        .to(q('[data-pp="vendor"]'), { "--k": 1, opacity: 0, duration: 0.16, stagger: 0.03, ease: "power1.in" }, 0.15)
        .to(q('[data-pp="vendor-box"]'), { scale: 0.9, duration: 0.16, stagger: 0.03, ease: "power1.in" }, 0.15)
        // 2. "You" steps aside and turns from the dark centre into a light card.
        .to(q('[data-pp="you"]'), { "--k": 1, duration: 0.2, ease: "power2.inOut" }, 0.3)
        .to(q('[data-pp="you-dark"]'), { opacity: 0, duration: 0.08 }, 0.4)
        .to(q('[data-pp="you"]'), { color: "#1a1a1a", duration: 0.08 }, 0.4)
        // 3. Our position builds in: hub, copy, wires, then the three pillars.
        .fromTo(q('[data-pp="hub"]'), { opacity: 0 }, { opacity: 1, duration: 0.12 }, 0.42)
        .fromTo(q('[data-pp="hub-box"]'), { scale: 0.85 }, { scale: 1, duration: 0.12 }, 0.42)
        .fromTo(positionCopy, { opacity: 0, y: 48 }, { opacity: 1, y: 0, duration: 0.16 }, 0.44)
        .fromTo(q('[data-pp="wire"]'), { opacity: 0 }, { opacity: 1, duration: 0.12, stagger: (i) => (i % 4) * 0.03 }, 0.46)
        .fromTo(q('[data-pp="pillar"]'), { opacity: 0 }, { opacity: 1, duration: 0.12, stagger: 0.05 }, 0.5)
        .fromTo(q('[data-pp="pillar-box"]'), { x: 12 }, { x: 0, duration: 0.12, stagger: 0.05, ease: "power2.out" }, 0.5)
        // Hold the finished picture for the rest of the pinned scroll.
        .to({}, { duration: 0 }, 1);
    },
    { scope: root },
  );

  const spokes = (v: "d" | "m"): Wire[] =>
    VENDORS.map((n, i) => ({ from: n[v] as P, to: YOU[v], runs: [CHAOS[i]], attr: "spoke" }));
  const wires = (v: "d" | "m"): Wire[] => [
    { from: ME[v], to: HUB[v], runs: CALM[0], attr: "wire" },
    ...PILLARS.map((p, i) => ({ from: HUB[v], to: p[v], runs: CALM[i + 1], attr: "wire" })),
  ];

  return (
    <section
      ref={root}
      id="the-problem"
      // Sets its own height (the pin length); keep the page's full-screen section rule off it.
      data-screen="auto"
      aria-label={`${t("problem.eyebrow")} / ${t("position.eyebrow")}`}
      className="relative h-[200svh] scroll-mt-0 bg-white md:h-[200vh]"
    >
      <span id="our-position" className="absolute top-1/2" aria-hidden />
      <div className="sticky top-0 flex h-svh items-center overflow-hidden px-page-9 pb-6 pt-20 md:h-screen md:pb-0 md:pt-16">
        <div className="mx-auto grid w-full max-w-[1400px] grid-cols-1 items-center gap-6 md:grid-cols-2 md:gap-10">
          {/* Both texts share one cell and swap as the timeline runs. */}
          <div className="grid">
            <Copy
              id="problem-copy"
              eyebrow={t("problem.eyebrow")}
              lead={t("problem.lead")}
              strong={t("problem.strong")}
              body={t("problem.body")}
            />
            <Copy
              id="position-copy"
              eyebrow={t("position.eyebrow")}
              lead={t("position.lead")}
              strong={t("position.strong")}
              body={t("position.body")}
              hidden
            />
          </div>

          <div
            role="img"
            aria-label={`${t("problem.diagramLabel")} ${t("position.diagramLabel")}`}
            className="relative mx-auto aspect-square w-full max-w-[max(18rem,calc(100svh-24rem))] md:aspect-[5/4] md:max-w-[760px]"
          >
            <BothWires build={spokes} flow={styles.chaos} />
            <BothWires build={wires} flow={styles.calm} />

            {VENDORS.map((v) => (
              <div
                key={v.key}
                data-pp="vendor"
                className={`${styles.node} z-[2]`}
                style={{ ...place(v, toward(v, YOU)), ...nodeText }}
              >
                <div
                  data-pp="vendor-box"
                  className={`${nodeBox} w-max max-w-[104px] text-center [text-wrap:balance] md:max-w-none md:whitespace-nowrap`}
                >
                  {t(`problem.nodes.${v.key}`)}
                </div>
              </div>
            ))}

            {PILLARS.map(({ key, icon: Icon, color, ...spot }) => (
              <div
                key={key}
                data-pp="pillar"
                className={`${styles.node} z-[2]`}
                style={{ ...place(spot), ...nodeText, opacity: 0 }}
              >
                <span data-pp="pillar-box" className={`${nodeBox} flex flex-col items-center gap-1 text-center md:flex-row md:gap-3 md:text-left`}>
                  <Icon className="h-[1.25em] w-[1.25em] shrink-0" style={{ color }} strokeWidth={1.6} aria-hidden />
                  <span>
                    <span className="block whitespace-nowrap">{t(`position.pillars.${key}.title`)}</span>
                    <span className="mt-0.5 block max-w-[84px] font-mono text-[max(12px,0.6em)] leading-tight uppercase min-[360px]:max-w-none min-[360px]:whitespace-nowrap md:tracking-[0.04em] text-[#6b6b6b]">
                      {t(`position.pillars.${key}.caption`)}
                    </span>
                  </span>
                </span>
              </div>
            ))}

            <div
              data-pp="hub"
              className={`${styles.node} z-[3]`}
              style={{ ...place(HUB), fontSize: "clamp(15px, 1.5vw, 22px)", opacity: 0 }}
            >
              <div
                data-pp="hub-box"
                className="rounded-xs bg-bgDark px-3 py-2 font-outfit font-medium whitespace-nowrap text-white md:px-5 md:py-3"
              >
                NAVEGaid
              </div>
            </div>

            {/* One "You" card for both scenes: dark in the middle of the problem, light beside NAVEGaid. */}
            <div
              data-pp="you"
              className={`${styles.node} z-[4] overflow-hidden rounded-xs bg-[#efefef] px-3 py-2 font-outfit text-white md:px-5 md:py-3`}
              style={{ ...place(YOU, ME), fontSize: "clamp(15px, 1.5vw, 22px)" }}
            >
              <span data-pp="you-dark" className="absolute inset-0 bg-bgDark" aria-hidden />
              <span className="relative">{t("problem.you")}</span>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

