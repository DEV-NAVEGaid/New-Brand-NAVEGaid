"use client";

import Image from "next/image";
import { RotateCw } from "lucide-react";
import { Video } from "@/components/Video";
import { useIsDesktop } from "@/lib/hooks/useIsDesktop";
import { useTx } from "../_lib/locale";

export function ProductDemo() {
  const tx = useTx();
  // Only the visible breakpoint's <video> stays mounted so we never decode
  // and autoplay two copies of the same clip at once.
  const isDesktop = useIsDesktop();

  const showMobileVideo = isDesktop !== true;
  const showDesktopVideo = isDesktop !== false;

  return (
    <div className="relative w-full">
      {/* Mobile / tablet: overlapping showcase layout, scaled down from desktop */}
      <div
        className="lg:hidden relative w-full mx-auto"
        style={{ maxWidth: 360, paddingRight: "16%", paddingBottom: "26%" }}
      >
        {/* Ambient glow behind the After card */}
        <div
          className="absolute pointer-events-none"
          style={{
            width: "70%",
            aspectRatio: "1 / 1",
            background:
              "radial-gradient(ellipse, rgba(20,184,166,0.35) 0%, rgba(13,31,31,0) 70%)",
            top: 0,
            left: "5%",
            transform: "translateY(-10%)",
            zIndex: 0,
            opacity: 0.6,
          }}
        />

        {/* After: big interactive 360° spin video — anchors the overlap */}
        <div className="relative w-full animate-in fade-in duration-700 fill-mode-both">
          <DemoCard
            borderColor="rgba(20,184,166,0.55)"
            glow="rgba(20,184,166,0.3)"
            elevated
          >
            {showMobileVideo && (
              <Video
                src="/prodspin-pictures/ProdSpin-Video.mp4"
                className="w-full h-auto block"
                autoPlay
                loop
                muted
                controls={false}
                preload="auto"
                priority
              />
            )}
            <Badge tone="accent" position="top-left" compact>
              <RotateCw size={9} />
              {tx({ en: "After", de: "Nachher" })}
            </Badge>
          </DemoCard>

          {/* Before: smaller static product photo, offset from the bottom-right corner */}
          <div
            className="absolute z-20"
            style={{
              bottom: 0,
              right: 0,
              width: "60%",
              transform: "translate(28%, 82%)",
            }}
          >
            <div className="animate-in fade-in duration-700 delay-300 fill-mode-both">
              <DemoCard
                borderColor="rgba(255,255,255,0.16)"
                glow="rgba(0,0,0,0.45)"
              >
                <Image
                  src="/prodspin-pictures/ProdSpin-Static.webp"
                  alt={tx({ en: "Before: static studio photo of a white running sneaker", de: "Vorher: statisches Studiofoto eines weißen Sneakers" })}
                  width={1408}
                  height={768}
                  className="w-full h-auto"
                  sizes="45vw"
                />
                <Badge tone="neutral" position="top-left" compact>
                  {tx({ en: "Before", de: "Vorher" })}
                </Badge>
              </DemoCard>
              <span
                className="block mt-1.5 text-left text-[10px] text-gray-400 font-geist"
                style={{ fontWeight: 600 }}
              >
                {tx({ en: "Static product photo", de: "Statisches Produktfoto" })}
              </span>
            </div>
          </div>

          {/* Curved connector arrow, in the gap between the two cards */}
          <div
            className="absolute pointer-events-none"
            style={{
              width: "20%",
              aspectRatio: "80 / 100",
              bottom: 0,
              right: 0,
              transform: "translate(95%, -38%)",
              zIndex: 15,
            }}
          >
            <svg
              className="absolute inset-0 w-full h-full"
              viewBox="0 0 80 100"
              fill="none"
            >
              <path
                d="M62 88 C 70 60, 55 34, 22 16"
                stroke="#2dd4bf"
                strokeWidth="2"
                strokeLinecap="round"
              />
              <path
                d="M34 10 L22 16 L26 30"
                stroke="#2dd4bf"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </div>

          {/* Interactive 360° spin caption, anchored bottom-left of the After card */}
          <div
            className="absolute z-20 flex items-center gap-1.5"
            style={{ bottom: -22 }}
          >
            <RotateCw size={11} className="text-teal-400" />
            <span
              className="text-teal-300 font-geist text-xs"
              style={{ fontWeight: 600 }}
            >
              {tx({ en: "Interactive 360° spin", de: "360°-Ansicht" })}
            </span>
          </div>
        </div>
      </div>

      {/* Desktop: overlapping showcase layout */}
      <div
        className="hidden lg:block relative"
        style={{ paddingRight: "22%", paddingBottom: "20%" }}
      >
        {/* Ambient glow behind the After card */}
        <div
          className="absolute pointer-events-none"
          style={{
            width: "60%",
            aspectRatio: "1 / 1",
            background:
              "radial-gradient(ellipse, rgba(20,184,166,0.35) 0%, rgba(13,31,31,0) 70%)",
            top: 0,
            left: "10%",
            transform: "translateY(-10%)",
            zIndex: 0,
            opacity: 0.6,
          }}
        />

        {/* After: big interactive 360° spin video — anchors the overlap */}
        <div className="relative w-full animate-in fade-in duration-700 fill-mode-both">
          <DemoCard
            borderColor="rgba(20,184,166,0.55)"
            glow="rgba(20,184,166,0.3)"
            elevated
          >
            {showDesktopVideo && (
              <Video
                src="/prodspin-pictures/ProdSpin-Video.mp4"
                className="w-full h-auto block transition-transform duration-500 ease-out group-hover:scale-110"
                autoPlay
                loop
                muted
                controls={false}
                preload="auto"
                priority
              />
            )}
            <Badge tone="accent" position="top-left">
              <RotateCw size={11} />
              {tx({ en: "After", de: "Nachher" })}
            </Badge>
          </DemoCard>

          {/* Before: smaller static product photo, offset from the bottom-right corner */}
          <div
            className="absolute z-20"
            style={{
              bottom: 0,
              right: 0,
              width: "75%",
              transform: "translate(58%, 88%)",
            }}
          >
            <div className="animate-in fade-in duration-700 delay-300 fill-mode-both">
              <DemoCard
                borderColor="rgba(255,255,255,0.16)"
                glow="rgba(0,0,0,0.45)"
              >
                <Image
                  src="/prodspin-pictures/ProdSpin-Static.webp"
                  alt={tx({ en: "Static product photo of a white running sneaker, before the 360° spin", de: "Statisches Produktfoto eines weißen Sneakers, vor der 360°-Ansicht" })}
                  width={1408}
                  height={768}
                  className="w-full h-auto transition-transform duration-500 ease-out group-hover:scale-110"
                  sizes="(min-width: 1024px) 220px, 40vw"
                />
                <Badge tone="neutral" position="top-left">
                  {tx({ en: "Before", de: "Vorher" })}
                </Badge>
              </DemoCard>
              <span
                className="block mt-2 text-left text-xs sm:text-sm text-gray-400 font-geist"
                style={{ fontWeight: 600 }}
              >
                {tx({ en: "Static product photo", de: "Statisches Produktfoto" })}
              </span>
            </div>
          </div>

          {/* Curved connector arrow, in the gap between the two cards */}
          <div
            className="absolute pointer-events-none"
            style={{
              width: "16%",
              aspectRatio: "80 / 100",
              bottom: 0,
              right: 0,
              transform: "translate(90%, -35%)",
              zIndex: 15,
            }}
          >
            <svg
              className="absolute inset-0 w-full h-full"
              viewBox="0 0 80 100"
              fill="none"
            >
              <path
                d="M62 88 C 70 60, 55 34, 22 16"
                stroke="#2dd4bf"
                strokeWidth="2"
                strokeLinecap="round"
              />
              <path
                d="M34 10 L22 16 L26 30"
                stroke="#2dd4bf"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </div>
        </div>

        <span
          className="block mt-3 text-left text-xs sm:text-sm text-teal-300 font-geist"
          style={{ fontWeight: 600 }}
        >
          {tx({ en: "Interactive 360° spin", de: "360°-Ansicht" })}
        </span>
      </div>
    </div>
  );
}

function DemoCard({
  children,
  borderColor,
  glow,
  elevated,
}: {
  children: React.ReactNode;
  borderColor: string;
  glow: string;
  elevated?: boolean;
}) {
  return (
    <div
      className="group relative w-full overflow-hidden rounded-xs"
      style={{
        border: `1px solid ${borderColor}`,
        boxShadow: elevated
          ? `0 0 0 1px rgba(20,184,166,0.15), 0 20px 60px ${glow}, 0 8px 24px rgba(0,0,0,0.45)`
          : `0 12px 32px ${glow}`,
        background: "#0d1f1f",
      }}
    >
      {children}
    </div>
  );
}

function Badge({
  tone,
  position,
  children,
  compact,
}: {
  tone: "neutral" | "accent";
  position: "top-left" | "top-right";
  children: React.ReactNode;
  compact?: boolean;
}) {
  const accent = tone === "accent";
  return (
    <div
      className={`absolute flex items-center gap-1.5 rounded-xs ${compact ? "top-2 px-1.5 py-0.5" : "top-3 px-2.5 py-1"}`}
      style={{
        ...(position === "top-left"
          ? { left: compact ? 8 : 12 }
          : { right: compact ? 8 : 12 }),
        background: accent ? "rgba(13,31,31,0.8)" : "rgba(13,31,31,0.85)",
        border: accent
          ? "1px solid rgba(20,184,166,0.45)"
          : "1px solid rgba(255,255,255,0.18)",
        backdropFilter: "blur(4px)",
      }}
    >
      <span
        className="flex items-center gap-1"
        style={{
          fontSize: compact ? 8 : 10,
          color: accent ? "#a7f3d0" : "#e2e8f0",
          fontWeight: 700,
          fontFamily: "var(--font-geist), sans-serif",
          letterSpacing: "0.04em",
        }}
      >
        {children}
      </span>
    </div>
  );
}
