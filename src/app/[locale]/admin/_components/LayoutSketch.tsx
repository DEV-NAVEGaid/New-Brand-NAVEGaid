import type { ReactNode } from "react";

/**
 * A small wireframe of what a layout preset (layoutPresets.ts, by id) does to a page, for the theme editor's
 * preset cards. Schematic on purpose: the real result is written by the site engine's revision.
 */
const INK = "#1a1a1a";
const LINE = "#c9c9c4";
const IMG = "#dcdcd7";
const SOFT = "#f1f1ee";

const Bar = ({ x, y, w, h = 2.5, c = LINE }: { x: number; y: number; w: number; h?: number; c?: string }) => (
  <rect x={x} y={y} width={w} height={h} rx={h / 2} fill={c} />
);

/** An image block with a little mountain, so it reads as a photo. */
const Img = ({ x, y, w, h, dark = false }: { x: number; y: number; w: number; h: number; dark?: boolean }) => (
  <g>
    <rect x={x} y={y} width={w} height={h} rx={2} fill={dark ? "#8f8f8a" : IMG} />
    <path
      d={`M${x + w * 0.15} ${y + h * 0.85} L${x + w * 0.42} ${y + h * 0.45} L${x + w * 0.58} ${y + h * 0.65} L${x + w * 0.7} ${y + h * 0.52} L${x + w * 0.88} ${y + h * 0.85} Z`}
      fill={dark ? "#77776f" : "#c4c4be"}
    />
  </g>
);

/** The usual header: logo left, links right. */
const Header = ({ y = 4 }: { y?: number }) => (
  <g>
    <Bar x={8} y={y} w={16} h={4} c={INK} />
    <Bar x={70} y={y + 0.75} w={9} />
    <Bar x={82} y={y + 0.75} w={9} />
    <Bar x={94} y={y + 0.75} w={9} />
    <rect x={106} y={y - 0.5} width={7} height={5} rx={1.5} fill={INK} />
  </g>
);

const Button = ({ x, y, light = false }: { x: number; y: number; light?: boolean }) => (
  <rect x={x} y={y} width={16} height={5} rx={1.5} fill={light ? "#ffffff" : INK} />
);

const Cards = ({ n, y, tall = false }: { n: number; y: number; tall?: boolean }) => {
  const gap = 4;
  const w = (104 - gap * (n - 1)) / n;
  const h = tall ? 30 : 22;
  return (
    <g>
      {Array.from({ length: n }, (_, i) => (
        <g key={i}>
          <Img x={8 + i * (w + gap)} y={y} w={w} h={h * 0.68} />
          <Bar x={8 + i * (w + gap)} y={y + h * 0.68 + 3} w={w * 0.7} c={INK} h={2} />
          <Bar x={8 + i * (w + gap)} y={y + h * 0.68 + 7} w={w * 0.5} h={2} />
        </g>
      ))}
    </g>
  );
};

/** A page section of text, for the spacing and width sketches. */
const Section = ({ x, y, w }: { x: number; y: number; w: number }) => (
  <g>
    <Bar x={x} y={y} w={w * 0.45} c={INK} h={3} />
    <Bar x={x} y={y + 6} w={w} h={2} />
    <Bar x={x} y={y + 10} w={w * 0.8} h={2} />
  </g>
);

const SKETCHES: Record<string, ReactNode> = {
  "hero-split": (
    <>
      <Header />
      <Bar x={8} y={22} w={44} h={5} c={INK} />
      <Bar x={8} y={30} w={36} h={5} c={INK} />
      <Bar x={8} y={41} w={46} />
      <Bar x={8} y={46} w={40} />
      <Button x={8} y={54} />
      <Img x={62} y={16} w={50} h={52} />
    </>
  ),
  "hero-centred": (
    <>
      <Img x={0} y={0} w={120} h={75} dark />
      <rect x={0} y={0} width={120} height={75} fill="#000" opacity={0.25} />
      <Bar x={8} y={4} w={16} h={4} c="#ffffff" />
      <Bar x={82} y={4.75} w={9} c="#ffffffaa" />
      <Bar x={94} y={4.75} w={9} c="#ffffffaa" />
      <Bar x={30} y={28} w={60} h={5} c="#ffffff" />
      <Bar x={38} y={36} w={44} h={5} c="#ffffff" />
      <Bar x={34} y={46} w={52} c="#ffffffaa" />
      <Button x={52} y={54} light />
    </>
  ),
  "hero-minimal": (
    <>
      <Header />
      <Bar x={14} y={22} w={92} h={8} c={INK} />
      <Bar x={26} y={33} w={68} h={8} c={INK} />
      <Bar x={32} y={48} w={56} />
      <Button x={52} y={57} />
    </>
  ),
  "header-centred": (
    <>
      <Bar x={50} y={5} w={20} h={5} c={INK} />
      <Bar x={34} y={14} w={9} />
      <Bar x={47} y={14} w={9} />
      <Bar x={60} y={14} w={9} />
      <Bar x={73} y={14} w={9} />
      <rect x={106} y={5} width={7} height={5} rx={1.5} fill={INK} />
      <line x1={0} y1={21} x2={120} y2={21} stroke={LINE} strokeWidth={0.6} />
      <Img x={8} y={27} w={104} h={40} />
    </>
  ),
  "header-classic": (
    <>
      <Header y={6} />
      <line x1={0} y1={16} x2={120} y2={16} stroke={LINE} strokeWidth={0.6} />
      <Img x={8} y={22} w={104} h={45} />
    </>
  ),
  "header-over": (
    <>
      <Img x={0} y={0} w={120} h={48} dark />
      <Bar x={8} y={5} w={16} h={4} c="#ffffff" />
      <Bar x={70} y={5.75} w={9} c="#ffffffcc" />
      <Bar x={82} y={5.75} w={9} c="#ffffffcc" />
      <Bar x={94} y={5.75} w={9} c="#ffffffcc" />
      <rect x={106} y={4.5} width={7} height={5} rx={1.5} fill="#ffffff" />
      <Bar x={8} y={28} w={50} h={5} c="#ffffff" />
      <Bar x={8} y={36} w={36} c="#ffffffaa" />
      <rect x={0} y={52} width={120} height={9} fill={SOFT} />
      <Bar x={8} y={55} w={16} h={3.5} c={INK} />
      <Bar x={82} y={55.5} w={9} />
      <Bar x={94} y={55.5} w={9} />
      <text x={60} y={71} fontSize={4.5} textAnchor="middle" fill="#8a8a85">
        solid after scrolling
      </text>
    </>
  ),
  "grid-3": (
    <>
      <Header />
      <Bar x={8} y={17} w={34} h={3.5} c={INK} />
      <Cards n={3} y={25} tall />
    </>
  ),
  "grid-4": (
    <>
      <Header />
      <Bar x={8} y={17} w={34} h={3.5} c={INK} />
      <Cards n={4} y={25} tall />
    </>
  ),
  "grid-2": (
    <>
      <Header />
      <Bar x={8} y={17} w={34} h={3.5} c={INK} />
      <Img x={8} y={24} w={50} h={34} />
      <Img x={62} y={24} w={50} h={34} />
      <Bar x={8} y={62} w={34} c={INK} h={2} />
      <Bar x={62} y={62} w={34} c={INK} h={2} />
      <Bar x={8} y={66} w={24} h={2} />
      <Bar x={62} y={66} w={24} h={2} />
    </>
  ),
  "space-airy": (
    <>
      <Header />
      <Section x={20} y={20} w={80} />
      <line x1={8} y1={42} x2={112} y2={42} stroke={LINE} strokeWidth={0.6} strokeDasharray="2 2" />
      <Section x={20} y={52} w={80} />
    </>
  ),
  "space-compact": (
    <>
      <Header />
      <Section x={20} y={15} w={80} />
      <line x1={8} y1={30} x2={112} y2={30} stroke={LINE} strokeWidth={0.6} strokeDasharray="2 2" />
      <Section x={20} y={34} w={80} />
      <line x1={8} y1={49} x2={112} y2={49} stroke={LINE} strokeWidth={0.6} strokeDasharray="2 2" />
      <Section x={20} y={53} w={80} />
    </>
  ),
  "width-narrow": (
    <>
      <Header />
      <rect x={0} y={16} width={120} height={20} fill={IMG} />
      <Section x={30} y={42} w={60} />
      {[30, 51, 72].map((x) => (
        <Img key={x} x={x} y={59} w={18} h={12} />
      ))}
      <line x1={30} y1={16} x2={30} y2={75} stroke="#9a9a95" strokeWidth={0.5} strokeDasharray="1.5 1.5" />
      <line x1={90} y1={16} x2={90} y2={75} stroke="#9a9a95" strokeWidth={0.5} strokeDasharray="1.5 1.5" />
    </>
  ),
  "width-wide": (
    <>
      <Header />
      <rect x={0} y={16} width={120} height={20} fill={IMG} />
      <Section x={4} y={42} w={112} />
      <line x1={4} y1={16} x2={4} y2={75} stroke="#9a9a95" strokeWidth={0.5} strokeDasharray="1.5 1.5" />
      <line x1={116} y1={16} x2={116} y2={75} stroke="#9a9a95" strokeWidth={0.5} strokeDasharray="1.5 1.5" />
      <Cards n={4} y={58} />
    </>
  ),
  "footer-minimal": (
    <>
      <Section x={8} y={8} w={104} />
      <Cards n={3} y={26} />
      <rect x={0} y={63} width={120} height={12} fill={INK} />
      <Bar x={8} y={67.5} w={12} h={3} c="#ffffff" />
      <Bar x={50} y={68} w={8} c="#ffffff88" h={2} />
      <Bar x={62} y={68} w={8} c="#ffffff88" h={2} />
      <Bar x={92} y={68} w={20} c="#ffffff55" h={2} />
    </>
  ),
  "footer-columns": (
    <>
      <Section x={8} y={6} w={104} />
      <rect x={0} y={30} width={120} height={45} fill={INK} />
      {[8, 36, 64, 92].map((x, i) => (
        <g key={x}>
          <Bar x={x} y={37} w={i ? 14 : 18} h={i ? 2.5 : 4} c="#ffffff" />
          <Bar x={x} y={45} w={18} h={2} c="#ffffff66" />
          <Bar x={x} y={50} w={14} h={2} c="#ffffff66" />
          <Bar x={x} y={55} w={16} h={2} c="#ffffff66" />
        </g>
      ))}
      <line x1={8} y1={64} x2={112} y2={64} stroke="#ffffff33" strokeWidth={0.6} />
      <Bar x={8} y={68} w={30} h={2} c="#ffffff44" />
    </>
  ),
};

export function LayoutSketch({ id, className }: { id: string; className?: string }) {
  return (
    <svg viewBox="0 0 120 75" className={className} role="img" aria-hidden>
      <rect width={120} height={75} fill="#ffffff" />
      {SKETCHES[id] ?? null}
    </svg>
  );
}

export const hasSketch = (id: string) => id in SKETCHES;
