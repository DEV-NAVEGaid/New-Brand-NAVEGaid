"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import Image from "next/image";
import { ChevronLeft, ExternalLink, Maximize2, Minimize2, Monitor, Play, Smartphone } from "lucide-react";
import type { ThemeScreenshot } from "@/lib/schemas/shopifyTheme";

type Device = "desktop" | "mobile";

/** Desktop mode renders the store this wide and scales it down to fit, so it always shows its desktop layout. */
const DESKTOP_WIDTH = 1440;
/** The demo store's own content often paints a moment after its load event; keep the thumbnail up until then. */
const REVEAL_DELAY_MS = 700;
/** The thumbnail wipe; matches the preview-wipe animation in tailwind.config.ts. */
const WIPE_MS = 1100;
const WIPE_EASE = "cubic-bezier(0.65, 0, 0.35, 1)";

export interface StorePreviewLabels {
  viewDemo: string;
  back: string;
  desktop: string;
  mobile: string;
  fullscreen: string;
  exitFullscreen: string;
  open: string;
  loading: string;
  frameTitle: string;
  thumbnailAlt: string;
}

/**
 * The media column of the theme detail page when the theme has an embeddable demo store
 * (checked on the server, see lib/themes/embed.ts). It starts as a thumbnail; "View live demo"
 * turns the section dark, hides the sidebar, widens the frame and fades the live store in over
 * the thumbnail, like Shopify's theme store.
 */
export default function StorePreview({
  url,
  thumbnail,
  labels,
  sidebar,
}: {
  url: string;
  thumbnail: ThemeScreenshot;
  labels: StorePreviewLabels;
  sidebar: ReactNode;
}) {
  const sectionRef = useRef<HTMLDivElement>(null);
  const frameRef = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState(false);
  // The iframe only loads once someone asks for the demo, and stays loaded after that.
  const [src, setSrc] = useState<string>();
  const [revealed, setRevealed] = useState(false);
  const [device, setDevice] = useState<Device>("desktop");
  const [fullscreen, setFullscreen] = useState(false);
  const [frameWidth, setFrameWidth] = useState(0);
  const [isDesktopScreen, setIsDesktopScreen] = useState(false);

  useEffect(() => {
    const query = window.matchMedia("(min-width: 1024px)");
    const sync = () => setIsDesktopScreen(query.matches);
    sync();
    query.addEventListener("change", sync);
    return () => query.removeEventListener("change", sync);
  }, []);

  // Follows the frame while it widens, so the scaled store grows with it.
  useEffect(() => {
    const frame = frameRef.current;
    if (!frame) return;
    const observer = new ResizeObserver(([entry]) => setFrameWidth(entry.contentRect.width));
    observer.observe(frame);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const sync = () => setFullscreen(document.fullscreenElement === sectionRef.current);
    document.addEventListener("fullscreenchange", sync);
    return () => document.removeEventListener("fullscreenchange", sync);
  }, []);

  // --- "View live demo" pill that replaces the mouse cursor over the thumbnail ---
  // Moved with a ref and requestAnimationFrame, not state, so following the mouse never re-renders.
  const followerRef = useRef<HTMLSpanElement>(null);
  const followerTarget = useRef({ x: 0, y: 0 });
  const followerPos = useRef({ x: 0, y: 0 });
  const followerFrame = useRef(0);
  const [followerVisible, setFollowerVisible] = useState(false);

  useEffect(() => {
    if (!followerVisible) return;
    // Eases toward the mouse for a soft trail; jumps straight there for reduced motion.
    const ease = window.matchMedia("(prefers-reduced-motion: reduce)").matches ? 1 : 0.25;
    const tick = () => {
      const { x, y } = followerTarget.current;
      followerPos.current.x += (x - followerPos.current.x) * ease;
      followerPos.current.y += (y - followerPos.current.y) * ease;
      if (followerRef.current) {
        followerRef.current.style.transform = `translate3d(${followerPos.current.x}px, ${followerPos.current.y}px, 0) translate(-50%, -50%)`;
      }
      followerFrame.current = requestAnimationFrame(tick);
    };
    followerFrame.current = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(followerFrame.current);
  }, [followerVisible]);

  function moveFollower(event: React.PointerEvent<HTMLElement>, entering = false) {
    // Mouse only: on touch screens a tap on the thumbnail opens the preview directly.
    if (event.pointerType !== "mouse") return;
    const rect = event.currentTarget.getBoundingClientRect();
    followerTarget.current = { x: event.clientX - rect.left, y: event.clientY - rect.top };
    if (entering || !followerVisible) {
      followerPos.current = { ...followerTarget.current };
      setFollowerVisible(true);
    }
  }

  function open() {
    setFollowerVisible(false);
    setActive(true);
    setSrc(url);
    const section = sectionRef.current;
    // Bring the preview under the fixed site header.
    if (section) window.scrollTo({ top: section.getBoundingClientRect().top + window.scrollY - 96, behavior: "smooth" });
  }

  function close() {
    if (document.fullscreenElement) void document.exitFullscreen();
    setActive(false);
  }

  function toggleFullscreen() {
    if (document.fullscreenElement) {
      void document.exitFullscreen();
    } else if (sectionRef.current?.requestFullscreen) {
      void sectionRef.current.requestFullscreen();
    } else {
      // No Fullscreen API (iPhone Safari): open the store itself instead.
      window.open(url, "_blank", "noopener,noreferrer");
    }
  }

  const scaled = isDesktopScreen && device === "desktop" && frameWidth > 0;
  // Narrower frames scale a 1440px store down; wider ones just render the store at the frame's width.
  const renderWidth = Math.max(DESKTOP_WIDTH, frameWidth);
  const scale = scaled ? frameWidth / renderWidth : 1;
  const showStore = active && revealed;

  const iconButton = "flex size-10 items-center justify-center rounded-full transition-colors";
  const deviceButton = (value: Device, label: string, Icon: typeof Monitor) => (
    <button
      type="button"
      onClick={() => setDevice(value)}
      aria-pressed={device === value}
      aria-label={label}
      title={label}
      className={`${iconButton} ${device === value ? "bg-black/[0.08] text-[var(--theme-dark)]" : "text-black/45 hover:text-[var(--theme-dark)]"}`}
    >
      <Icon aria-hidden className="size-5 stroke-[1.5]" />
    </button>
  );

  return (
    <div
      ref={sectionRef}
      // Stays light in preview mode, so the section doesn't blend into the dark theme header above.
      className={`bg-[var(--theme-surface)] ${
        fullscreen ? "flex h-screen flex-col" : ""
      }`}
    >
      <div
        className={`mx-auto grid items-start px-4 transition-[grid-template-columns,gap,padding,max-width] duration-700 ease-out-strong ${
          active
            ? "max-w-[1760px] gap-0 py-3 lg:grid-cols-[minmax(0,1fr)_0px] lg:px-4 lg:py-4"
            : "max-w-[1440px] gap-6 py-6 lg:grid-cols-[minmax(0,1fr)_340px] lg:gap-14 lg:px-6 lg:py-12"
        } ${fullscreen ? "w-full max-w-none flex-1 lg:py-3" : ""}`}
      >
        <div className={`flex min-w-0 flex-col ${fullscreen ? "h-full" : ""}`}>
          {/* Toolbar, only in preview mode; grows open like Shopify's. */}
          <div
            className={`grid transition-[grid-template-rows,opacity] duration-700 ease-out-strong ${
              active ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0"
            }`}
            inert={!active}
          >
            <div className="overflow-hidden">
              <div className="flex h-14 items-center gap-1 text-[var(--theme-dark)] lg:h-16">
                <button type="button" onClick={close} aria-label={labels.back} title={labels.back} className={`${iconButton} hover:bg-black/[0.06]`}>
                  <ChevronLeft aria-hidden className="size-5" />
                </button>
                <div className="flex flex-1 items-center justify-center gap-1">
                  {/* Phones always see the phone layout, so the switch only shows where it makes a difference. */}
                  <div className="hidden items-center gap-1 lg:flex">
                    {deviceButton("desktop", labels.desktop, Monitor)}
                    {deviceButton("mobile", labels.mobile, Smartphone)}
                  </div>
                  <button
                    type="button"
                    onClick={toggleFullscreen}
                    aria-label={fullscreen ? labels.exitFullscreen : labels.fullscreen}
                    title={fullscreen ? labels.exitFullscreen : labels.fullscreen}
                    className={`${iconButton} text-black/45 hover:text-[var(--theme-dark)]`}
                  >
                    {fullscreen ? <Minimize2 aria-hidden className="size-5 stroke-[1.5]" /> : <Maximize2 aria-hidden className="size-5 stroke-[1.5]" />}
                  </button>
                </div>
                <a
                  href={url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex h-9 items-center gap-2 rounded-xs border border-black/20 px-4 font-geist text-sm transition-colors hover:bg-black/[0.05]"
                >
                  {labels.open}
                  <ExternalLink aria-hidden className="size-4 stroke-[1.5]" />
                </a>
              </div>
            </div>
          </div>

          {/* Frame, capped at 700px tall; the store scrolls inside it. */}
          <div
            ref={frameRef}
            className={`relative overflow-hidden rounded-xs shadow-[0_8px_30px_rgba(0,0,0,0.08)] transition-colors duration-500 ${
              active && device === "mobile" && isDesktopScreen ? "bg-transparent" : "bg-white"
            } ${fullscreen ? "min-h-0 flex-1" : "h-[min(880px,80svh)] lg:h-[880px]"}`}
          >
            {/* Thumbnail: the default view, and the cover the scanner sweeps away. It's clipped rather
                than the iframe, since a clipped cross-origin frame can lag behind the scan line. */}
            <div
              className="absolute inset-0 z-10"
              // Same duration and curve as the preview-wipe keyframes, so the edge stays under the scan line.
              style={{ clipPath: showStore ? "inset(100% 0% 0% 0%)" : "inset(0% 0% 0% 0%)", transition: `clip-path ${WIPE_MS}ms ${WIPE_EASE}` }}
            >
              <Image
                src={thumbnail.src}
                alt={labels.thumbnailAlt}
                fill
                priority
                sizes="(min-width: 1024px) min(1400px, calc(100vw - 48px)), 100vw"
                className={`object-cover object-top transition-[filter,transform] duration-1000 ease-out-strong ${
                  active ? "scale-[1.015] blur-[3px] saturate-[0.85]" : ""
                }`}
              />
              {!active && (
                <button
                  type="button"
                  onClick={open}
                  onPointerEnter={(e) => moveFollower(e, true)}
                  onPointerMove={moveFollower}
                  onPointerLeave={() => setFollowerVisible(false)}
                  // With a mouse the pill below is the cursor, so the arrow is hidden.
                  className="absolute inset-0 cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-4 focus-visible:outline-[var(--theme-dark)] [@media(pointer:fine)]:cursor-none"
                  aria-label={labels.viewDemo}
                />
              )}
              {/* Touch screens have no cursor pill, so a static one shows the thumbnail can be tapped. */}
              {!active && (
                <span
                  aria-hidden
                  className="pointer-events-none absolute inset-0 hidden items-center justify-center [@media(hover:none)]:flex"
                >
                  <span className="flex items-center gap-2 rounded-xs bg-[var(--theme-dark)] px-5 py-3 font-geist text-sm font-medium text-white shadow-[0_10px_30px_rgba(0,0,0,0.25)]">
                    <Play className="size-3.5 fill-current" />
                    {labels.viewDemo}
                  </span>
                </span>
              )}
            </div>

            {/* The cursor over the thumbnail: a "View live demo" pill that trails the mouse. */}
            <span
              ref={followerRef}
              aria-hidden
              className="pointer-events-none absolute left-0 top-0 z-20 will-change-transform"
            >
              <span
                className={`flex items-center gap-2 whitespace-nowrap rounded-xs bg-[var(--theme-dark)] px-5 py-3 font-geist text-sm font-medium text-white shadow-[0_10px_30px_rgba(0,0,0,0.25)] transition-[opacity,transform] duration-200 ease-out-strong ${
                  followerVisible && !active ? "scale-100 opacity-100" : "scale-75 opacity-0"
                }`}
              >
                <Play className="size-3.5 fill-current" />
                {labels.viewDemo}
              </span>
            </span>

            {/* The live store, uncovered from the top as the thumbnail is swept away. */}
            {src && (
              <div
                className={`absolute inset-0 flex justify-center ${device === "mobile" && isDesktopScreen ? "bg-[var(--theme-surface)] py-6" : ""}`}
                inert={!showStore}
              >
                <iframe
                  src={src}
                  title={labels.frameTitle}
                  onLoad={() => window.setTimeout(() => setRevealed(true), REVEAL_DELAY_MS)}
                  // Lets the store run its scripts and cart, but not navigate this page away.
                  sandbox="allow-scripts allow-same-origin allow-forms allow-popups allow-popups-to-escape-sandbox"
                  referrerPolicy="no-referrer-when-downgrade"
                  style={
                    scaled
                      ? { width: renderWidth, height: `${100 / scale}%`, transform: `scale(${scale})`, transformOrigin: "top left" }
                      : undefined
                  }
                  className={
                    scaled
                      ? "absolute left-0 top-0 bg-white"
                      : device === "mobile" && isDesktopScreen
                        ? "h-full w-[390px] rounded-[28px] border-[10px] border-[#111] bg-white"
                        : "h-full w-full bg-white"
                  }
                />
              </div>
            )}

            {/* Scanner: sweeps the blurred thumbnail while loading, then leads the wipe once. */}
            {active && !revealed && <Scanner className="animate-preview-scan" />}
            {showStore && <Scanner key="wipe" className="animate-preview-wipe" />}
            <div
              className={`pointer-events-none absolute inset-0 z-30 flex items-center justify-center transition-opacity duration-500 ${
                active && !revealed ? "opacity-100" : "opacity-0"
              }`}
              role="status"
            >
              {active && !revealed && (
                <span className="flex items-center gap-3 rounded-xs bg-white/90 px-5 py-2.5 font-geist text-sm text-[#1f1f1f] shadow-lg backdrop-blur">
                  <span className="size-4 animate-spin rounded-full border-2 border-black/15 border-t-black/60" aria-hidden />
                  {labels.loading}
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Sidebar: slides away in preview mode so the store gets the full width. */}
        <div
          className={`order-first min-w-0 transition-[opacity,transform] duration-500 ease-out-strong lg:order-none lg:self-stretch ${
            // overflow-clip (not hidden) trims the 0px column without breaking the sidebar's sticky position.
            active ? "pointer-events-none translate-x-8 overflow-clip opacity-0 max-lg:hidden" : "opacity-100"
          }`}
          inert={active}
        >
          {sidebar}
        </div>
      </div>
    </div>
  );
}

/** A soft scan band: blurs what it passes over, with a bright leading edge. Its keyframes move `top` through the frame. */
function Scanner({ className }: { className: string }) {
  return (
    <div aria-hidden className={`pointer-events-none absolute inset-x-0 top-0 z-20 h-40 -translate-y-full ${className}`}>
      <div className="absolute inset-0 backdrop-blur-md [mask-image:linear-gradient(to_bottom,transparent,black)]" />
      <div className="absolute inset-0 bg-gradient-to-b from-transparent via-white/10 to-white/40" />
      <div className="absolute inset-x-0 bottom-0 h-[2px] bg-white shadow-[0_0_24px_6px_rgba(255,255,255,0.7)]" />
    </div>
  );
}
