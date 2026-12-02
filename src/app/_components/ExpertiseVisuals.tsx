"use client";

// Service visuals for the Expertise section, parked until the bento cards get their illustrations.

import { useId, type CSSProperties, type ReactNode } from "react";
import Image from "next/image";
import { useTranslations } from "next-intl";
import { ArrowDown, ArrowUp, Check, Database, Search } from "lucide-react";
import { cn } from "@/lib/utils/cn";
import styles from "./Expertise.module.css";

export type ServiceKey = "build" | "ai" | "migration" | "seo";

// --- Visuals ---

function BuildVisual() {
  const t = useTranslations("Expertise");
  const gradientId = useId();

  return (
    <div className="relative h-[260px] w-full max-w-[460px]">
      <div className="absolute bottom-0 left-12 right-0 top-10 rounded-xs bg-white p-4 shadow-[0_8px_30px_rgba(17,24,39,0.06)] sm:left-[72px]">
        <div className="flex items-center justify-end gap-2">
          <Image src="/logos/shopify-partner-web-development-logo.svg" alt="" width={16} height={18} />
          <p className="font-geist text-xs text-gray-500">{t("build.mock.sales")}</p>
          <span className="rounded-xs bg-emerald-50 px-1.5 py-0.5 font-geist text-[10px] text-emerald-600">
            ↑ +126%
          </span>
        </div>
        <svg viewBox="0 0 240 90" preserveAspectRatio="none" className="mt-10 h-[120px] w-full">
          <defs>
            <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#3b82f6" stopOpacity="0.25" />
              <stop offset="1" stopColor="#3b82f6" stopOpacity="0" />
            </linearGradient>
          </defs>
          {[22, 45, 68].map((y) => (
            <line key={y} x1="0" x2="240" y1={y} y2={y} stroke="#111827" strokeOpacity="0.06" />
          ))}
          <path
            d="M0 80 C 30 76, 45 60, 70 62 S 110 44, 135 46 S 175 24, 200 26 S 230 10, 240 8 L 240 90 L 0 90 Z"
            fill={`url(#${gradientId})`}
          />
          <path
            d="M0 80 C 30 76, 45 60, 70 62 S 110 44, 135 46 S 175 24, 200 26 S 230 10, 240 8"
            fill="none"
            stroke="#3b82f6"
            strokeWidth="2.5"
            strokeLinecap="round"
          />
        </svg>
      </div>

      <div className="absolute left-0 top-0 w-44 rounded-xs bg-accentBlue p-3 text-white shadow-lg">
        <p className="font-geist text-[11px] leading-tight text-white/80">{t("build.stats.revenue.label")}</p>
        <p className="mt-1 font-outfit text-3xl font-light">{t("build.stats.revenue.value")}</p>
      </div>

      <div className="absolute right-3 top-0 hidden items-center gap-2 rounded-xs sm:flex bg-white px-3 py-1.5 shadow-sm">
        <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
        <span className="font-geist text-xs text-gray-700">Shopify Plus</span>
      </div>
    </div>
  );
}

function AiVisual() {
  const t = useTranslations("Expertise");

  return (
    <div className="w-full max-w-[420px] rounded-xs bg-white p-4 shadow-[0_8px_30px_rgba(17,24,39,0.06)]">
      <div className="flex items-center gap-3 border-b border-gray-100 pb-3">
        <Image src="/navebot.svg" alt="" width={32} height={32} className="rounded-full" />
        <div>
          <p className="font-geist text-sm text-gray-900">{t("ai.mock.agent")}</p>
          <p className="flex items-center gap-1.5 font-geist text-xs text-emerald-600">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
            {t("ai.mock.status")}
          </p>
        </div>
      </div>
      <div className="space-y-2.5 py-3">
        <p className="ml-auto w-fit max-w-[80%] rounded-xs rounded-br-xs bg-[#f3f1ec] px-3.5 py-2 font-geist text-sm text-gray-800">
          {t("ai.mock.question")}
        </p>
        <p className="w-fit max-w-[85%] rounded-xs rounded-bl-xs bg-accentBlue px-3.5 py-2 font-geist text-sm text-white">
          {t("ai.mock.answer")}
        </p>
      </div>
      <ul className="flex flex-wrap gap-x-4 gap-y-1.5 border-t border-gray-100 pt-3">
        {(["task1", "task2", "task3"] as const).map((k) => (
          <li key={k} className="flex items-center gap-1.5 font-geist text-xs text-gray-600">
            <Check className="h-3.5 w-3.5 text-emerald-500" strokeWidth={2.5} />
            {t(`ai.mock.${k}`)}
          </li>
        ))}
      </ul>
    </div>
  );
}

type Platform = { name: string; logo?: string; custom?: boolean };

const PLATFORMS: Record<"woo" | "wix" | "wp" | "webflow" | "magento" | "big" | "square" | "custom", Platform> = {
  woo: { name: "WooCommerce" },
  wix: { name: "Wix", logo: "/logos/wix-dark-platform-logo.svg" },
  wp: {
    name: "WordPress",
    logo: "/logos/wordpress-ecommerce-web-development-logo.svg",
  },
  webflow: {
    name: "Webflow",
    logo: "/logos/webflow-web-development-platform-logo.svg",
  },
  magento: { name: "Magento" },
  big: { name: "BigCommerce" },
  square: { name: "Squarespace" },
  custom: { name: "Custom", custom: true },
};

const RINGS: {
  size: number;
  bottom: number;
  speed: string;
  reverse?: boolean;
  faint?: boolean;
  items: { platform: Platform; pos: CSSProperties }[];
}[] = [
  {
    size: 594,
    bottom: -170,
    speed: "15s",
    items: [
      { platform: PLATFORMS.woo, pos: { top: "6%", left: "10%" } },
      { platform: PLATFORMS.wix, pos: { top: "46%", right: "-7%" } },
      { platform: PLATFORMS.wp, pos: { top: "92%", right: "45%" } },
    ],
  },
  {
    size: 832,
    bottom: -314,
    speed: "20s",
    reverse: true,
    items: [
      { platform: PLATFORMS.webflow, pos: { top: "0%", left: "25%" } },
      { platform: PLATFORMS.magento, pos: { bottom: "45%", right: "-8%" } },
    ],
  },
  {
    size: 1072,
    bottom: -440,
    speed: "30s",
    faint: true,
    items: [
      { platform: PLATFORMS.big, pos: { top: "5%", left: "71%" } },
      { platform: PLATFORMS.square, pos: { bottom: "31%", right: "-4%" } },
      { platform: PLATFORMS.custom, pos: { bottom: "0%", left: "33%" } },
    ],
  },
];

function PlatformPill({ platform }: { platform: Platform }) {
  return (
    <span className="flex items-center gap-2 whitespace-nowrap rounded-xs border border-[#d1cabd]/60 bg-white px-3.5 py-2 font-geist text-sm text-gray-800 shadow-[0_4px_14px_rgba(17,24,39,0.06)]">
      {platform.logo ? (
        <Image src={platform.logo} alt="" width={16} height={16} className="h-4 w-4 object-contain" />
      ) : platform.custom ? (
        <Database className="h-4 w-4 text-gray-700" />
      ) : (
        <span className="flex h-4 w-4 items-center justify-center rounded-xs bg-bgDark font-outfit text-[9px] text-white">
          {platform.name.charAt(0)}
        </span>
      )}
      {platform.name}
    </span>
  );
}

function MigrationVisual() {
  return (
    <div className="absolute inset-x-0 bottom-0 h-full overflow-hidden">
      {/* Orbit is drawn at 976×336 and scaled to fit the panel. */}
      <div className="absolute bottom-0 left-1/2 h-[336px] w-[976px] origin-bottom -translate-x-1/2 scale-[0.5] sm:scale-[0.62] xl:scale-[0.72]">
        {RINGS.map((ring) => (
          <div
            key={ring.size}
            className={cn(
              "absolute rounded-full border",
              ring.faint ? "border-white/[0.08]" : "border-white/15 bg-white/[0.03]",
              styles.orbit,
            )}
            style={
              {
                width: ring.size,
                height: ring.size,
                left: `calc(50% - ${ring.size / 2}px)`,
                bottom: ring.bottom,
                "--orbit-speed": ring.speed,
                "--orbit-dir": ring.reverse ? "reverse" : "normal",
              } as CSSProperties
            }
          >
            {ring.items.map(({ platform, pos }) => (
              <div
                key={platform.name}
                className={cn("absolute", styles.orbitItem)}
                style={
                  {
                    ...pos,
                    "--orbit-speed": ring.speed,
                    "--orbit-counter": ring.reverse ? "normal" : "reverse",
                  } as CSSProperties
                }
              >
                <PlatformPill platform={platform} />
              </div>
            ))}
          </div>
        ))}

        <div
          className="absolute flex h-72 w-72 justify-center rounded-full border border-white/15 bg-white/[0.05] pt-14"
          style={{ left: "calc(50% - 144px)", bottom: "-2%" }}
        >
          <div className="flex h-16 w-16 items-center justify-center rounded-xs bg-white shadow-[0_8px_30px_rgba(17,24,39,0.08)]">
            <Image src="/logos/shopify-partner-web-development-logo.svg" alt="" width={30} height={34} />
          </div>
        </div>
      </div>
    </div>
  );
}

const KEYWORDS = [
  { key: "kw1", pos: 2, delta: 14 },
  { key: "kw2", pos: 4, delta: 9 },
  { key: "kw3", pos: 7, delta: -1 },
] as const;

function SeoVisual() {
  const t = useTranslations("Expertise");
  const gradientId = useId();

  return (
    <div className="relative w-full max-w-[460px] pt-8">
      <div className="rounded-xs bg-white p-4 shadow-[0_8px_30px_rgba(17,24,39,0.06)]">
        <div className="flex items-end justify-between">
          <div>
            <p className="font-geist text-xs text-gray-500">{t("seo.mock.traffic")}</p>
            <p className="mt-1 font-outfit text-3xl font-light text-gray-900">48.2k</p>
          </div>
          <span className="rounded-xs bg-emerald-50 px-2 py-0.5 font-geist text-[11px] text-emerald-600">
            ↑ +184%
          </span>
        </div>
        <svg viewBox="0 0 240 60" preserveAspectRatio="none" className="mt-3 h-[70px] w-full">
          <defs>
            <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#10b981" stopOpacity="0.22" />
              <stop offset="1" stopColor="#10b981" stopOpacity="0" />
            </linearGradient>
          </defs>
          <path
            d="M0 54 L 30 50 L 60 52 L 90 40 L 120 42 L 150 30 L 180 24 L 210 14 L 240 6 L 240 60 L 0 60 Z"
            fill={`url(#${gradientId})`}
          />
          <path
            d="M0 54 L 30 50 L 60 52 L 90 40 L 120 42 L 150 30 L 180 24 L 210 14 L 240 6"
            fill="none"
            stroke="#10b981"
            strokeWidth="2.5"
            strokeLinejoin="round"
            strokeLinecap="round"
          />
        </svg>
        <ul className="mt-3 divide-y divide-gray-100 border-t border-gray-100">
          {KEYWORDS.map(({ key, pos, delta }) => (
            <li key={key} className="flex items-center gap-3 py-2 font-geist text-xs">
              <Search className="h-3.5 w-3.5 shrink-0 text-gray-400" />
              <span className="flex-1 truncate text-gray-700">{t(`seo.mock.${key}`)}</span>
              <span className="w-6 text-right text-gray-900">#{pos}</span>
              <span
                className={cn(
                  "flex w-10 items-center justify-end gap-0.5",
                  delta > 0 ? "text-emerald-600" : "text-rose-500",
                )}
              >
                {delta > 0 ? <ArrowUp className="h-3 w-3" /> : <ArrowDown className="h-3 w-3" />}
                {Math.abs(delta)}
              </span>
            </li>
          ))}
        </ul>
      </div>

      <div className="absolute -top-1 right-4 flex items-center gap-2 rounded-xs bg-accentBlue px-3 py-2 text-white shadow-lg">
        <span className="font-outfit text-2xl font-light leading-none">98</span>
        <span className="font-geist text-[11px] leading-tight text-white/80">{t("seo.mock.speed")}</span>
      </div>
    </div>
  );
}

export const VISUALS: Record<ServiceKey, () => ReactNode> = {
  build: BuildVisual,
  ai: AiVisual,
  migration: MigrationVisual,
  seo: SeoVisual,
};
