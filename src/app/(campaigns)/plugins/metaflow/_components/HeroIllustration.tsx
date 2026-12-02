"use client";

import { useRef } from "react";
import {
  GitBranch,
  Upload,
  CloudUpload,
  Monitor,
  Database,
  Check,
  ChevronDown,
  ShoppingBag,
} from "lucide-react";
import { gsap } from "@/lib/utils/animation";
import { useGSAP } from "@gsap/react";

export function HeroIllustration() {
  const containerRef = useRef<HTMLDivElement>(null);

  useGSAP(
    () => {
      if (!containerRef.current) return;

      const center = containerRef.current.querySelector("[data-panel-center]");
      const satellites = gsap.utils.toArray<HTMLElement>("[data-panel-satellite]");
      const lines = gsap.utils.toArray<SVGPathElement>("[data-connect-line]");
      const nodes = gsap.utils.toArray<SVGGElement>("[data-connect-node]");

      // Initial states
      if (center) gsap.set(center, { opacity: 0, scale: 0.9 });
      gsap.set(satellites, { opacity: 0, y: 20 });
      gsap.set(lines, { opacity: 0 });
      gsap.set(nodes, { opacity: 0, scale: 0 });
      // Server HTML keeps the whole illustration hidden (see the container style), so it
      // never paints fully built and then blinks out when these initial states land.
      gsap.set(containerRef.current, { visibility: "visible" });

      const tl = gsap.timeline({ delay: 0.3 });

      // Center panel
      tl.to(center, { opacity: 1, scale: 1, duration: 0.4, ease: "power2.out" });

      // Satellite panels — stagger in, animate to their original opacities
      tl.to(
        satellites,
        {
          opacity: (i: number) => [0.7, 0.65, 0.7, 0.65][i],
          y: 0,
          duration: 0.45,
          stagger: 0.07,
          ease: "power2.out",
        },
        "-=0.3",
      );

      // SVG lines fade in
      tl.to(lines, { opacity: 0.7, duration: 0.5, stagger: 0.08, ease: "power1.inOut" }, "-=0.3");

      // Glow nodes
      tl.to(
        nodes,
        { opacity: 1, scale: 1, duration: 0.4, stagger: 0.04, ease: "back.out(2)" },
        "-=0.3",
      );

      // Idle float on satellites after entrance
      tl.call(() => {
        satellites.forEach((el, i) => {
          gsap.to(el, {
            y: i % 2 === 0 ? -5 : 5,
            duration: 3 + i * 0.3,
            ease: "sine.inOut",
            yoyo: true,
            repeat: -1,
          });
        });
      });
    },
    { scope: containerRef, dependencies: [] },
  );

  return (
    <div ref={containerRef} className="relative w-full min-w-[480px] min-h-[520px] flex items-center justify-center select-none" style={{ contain: "layout style", visibility: "hidden" }}>
      {/* Ambient glow behind main panel */}
      <div
        className="absolute"
        style={{
          width: 320,
          height: 320,
          background:
            "radial-gradient(ellipse, rgba(20,184,166,0.22) 0%, rgba(13,31,31,0) 70%)",
          top: "50%",
          left: "50%",
          transform: "translate(-50%,-50%)",
          zIndex: 0,
        }}
      />

      {/* Conditional Logic Panel (top-left, blurred, tilted) */}
      <div
        data-panel-satellite
        className="absolute"
        style={{
          width: 208,
          top: 18,
          left: 0,
          transform: "rotate(-4deg)",
          zIndex: 1,
          opacity: 0,
          willChange: "transform",
        }}
      >
        <Panel>
          <PanelHeader color="#14b8a6" icon={<GitBranch size={11} color="#14b8a6" />} title="Conditional Logic" />
          <div className="flex flex-col gap-2 mt-3">
            <ConditionRow label="If field_type" value="= dropdown" />
            <ConditionRow label="Show field" value="sub_options" />
            <div
              className="rounded-xs px-2 py-1.5 mt-1"
              style={{ background: "rgba(20,184,166,0.13)", border: "1px solid rgba(20,184,166,0.25)" }}
            >
              <div className="flex items-center gap-1.5">
                <div className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                <span style={{ fontSize: 10, color: "#a7f3d0", fontFamily: "var(--font-geist), sans-serif" }}>
                  2 active rules
                </span>
              </div>
            </div>
          </div>
        </Panel>
      </div>

      {/* File Upload Panel (bottom-left, blurred) */}
      <div
        data-panel-satellite
        className="absolute"
        style={{
          width: 196,
          bottom: 32,
          left: 10,
          transform: "rotate(3deg)",
          zIndex: 1,
          opacity: 0,
          willChange: "transform",
        }}
      >
        <Panel>
          <PanelHeader color="#6366f1" icon={<Upload size={11} color="#6366f1" />} title="File Upload Field" />
          <div className="flex flex-col gap-2 mt-3">
            <div
              className="rounded-xs flex flex-col items-center justify-center py-3 gap-1"
              style={{ border: "1.5px dashed rgba(99,102,241,0.45)", background: "rgba(99,102,241,0.07)" }}
            >
              <CloudUpload size={18} color="#818cf8" />
              <span style={{ fontSize: 9, color: "#c7d2fe", fontFamily: "var(--font-geist), sans-serif" }}>
                Drop files here
              </span>
            </div>
            <div className="flex gap-1.5">
              <Tag label="PNG" />
              <Tag label="JPG" />
              <Tag label="PDF" />
            </div>
          </div>
        </Panel>
      </div>

      {/* Main Form Builder Panel (center, sharp) */}
      <div
        data-panel-center
        className="relative"
        style={{
          width: 272,
          zIndex: 10,
          boxShadow: "0 4px 24px rgba(0,0,0,0.4)",
        }}
      >
        <Panel elevated>
          {/* Panel title bar */}
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2">
              <div className="flex gap-1">
                <div className="w-2.5 h-2.5 rounded-full" style={{ background: "#ff5f57" }} />
                <div className="w-2.5 h-2.5 rounded-full" style={{ background: "#febc2e" }} />
                <div className="w-2.5 h-2.5 rounded-full" style={{ background: "#28c840" }} />
              </div>
            </div>
            <span
              style={{
                fontSize: 10,
                color: "#5eead4",
                fontFamily: "var(--font-geist), sans-serif",
                letterSpacing: "0.05em",
                fontWeight: 600,
              }}
            >
              METAFLOW BUILDER
            </span>
            <div className="w-4 h-4 opacity-0" />
          </div>

          {/* Form title */}
          <div
            className="rounded-xs px-3 py-2 mb-3"
            style={{ background: "rgba(255,255,255,0.05)", border: "1px solid rgba(255,255,255,0.1)" }}
          >
            <span style={{ fontSize: 11, color: "#e2e8f0", fontFamily: "var(--font-geist), sans-serif", fontWeight: 600 }}>
              B2B Order Details Form
            </span>
          </div>

          {/* Fields */}
          <div className="flex flex-col gap-2">
            <FormField label="Customer Name" type="text" value="Jane Smith" active />
            <FormField label="Company Name" type="text" value="Acme Corp Ltd." />
            <FormField label="VAT Number" type="text" value="GB123456789" />
            <FormField label="Purchase Order #" type="text" value="PO-2026-00482" />
          </div>

          {/* Metafield save indicator */}
          <div
            className="flex items-center gap-2 mt-3 rounded-xs px-2.5 py-2"
            style={{ background: "rgba(20,184,166,0.14)", border: "1px solid rgba(20,184,166,0.3)" }}
          >
            <ShoppingBag size={12} color="#5eead4" />
            <span style={{ fontSize: 9.5, color: "#99f6e4", fontFamily: "var(--font-geist), sans-serif" }}>
              Saving to <strong>order.metafields</strong>
            </span>
            <div className="ml-auto flex items-center gap-1">
              <div
                className="w-1.5 h-1.5 rounded-full"
                style={{ background: "#34d399", boxShadow: "0 0 4px #34d399" }}
              />
            </div>
          </div>

          {/* Submit button */}
          <button
            className="w-full mt-3 rounded-xs py-2"
            style={{
              background: "linear-gradient(90deg, #0d9488 0%, #14b8a6 100%)",
              border: "none",
              color: "#fff",
              fontSize: 11,
              fontFamily: "var(--font-geist), sans-serif",
              fontWeight: 700,
              letterSpacing: "0.04em",
              cursor: "default",
            }}
          >
            SUBMIT FORM
          </button>
        </Panel>
      </div>

      {/* Form Preview Panel (right, blurred) */}
      <div
        data-panel-satellite
        className="absolute"
        style={{
          width: 200,
          top: 28,
          right: 0,
          transform: "rotate(4deg)",
          zIndex: 1,
          opacity: 0,
          willChange: "transform",
        }}
      >
        <Panel>
          <PanelHeader color="#f59e0b" icon={<Monitor size={11} color="#f59e0b" />} title="Form Preview" />
          <div
            className="rounded-xs overflow-hidden mt-3"
            style={{ border: "1px solid rgba(255,255,255,0.08)" }}
          >
            {/* Mini storefront mock */}
            <div style={{ background: "#1a1a2e", padding: "8px" }}>
              <div
                className="rounded-xs"
                style={{ background: "rgba(245,158,11,0.12)", padding: "6px 8px", marginBottom: 6 }}
              >
                <div style={{ height: 6, width: "70%", background: "rgba(255,255,255,0.15)", borderRadius: 2, marginBottom: 4 }} />
                <div style={{ height: 4, width: "50%", background: "rgba(255,255,255,0.08)", borderRadius: 2 }} />
              </div>
              {[1, 2, 3].map((i) => (
                <div key={i} className="flex items-center gap-1.5 mb-1.5">
                  <div style={{ width: 6, height: 6, borderRadius: 2, background: "rgba(245,158,11,0.4)", flexShrink: 0 }} />
                  <div style={{ height: 5, flex: 1, background: "rgba(255,255,255,0.1)", borderRadius: 2 }} />
                </div>
              ))}
              <div
                className="rounded-xs mt-2"
                style={{
                  background: "linear-gradient(90deg, #d97706, #f59e0b)",
                  height: 18,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <span style={{ fontSize: 8, color: "#fff", fontFamily: "var(--font-geist), sans-serif", fontWeight: 700 }}>
                  ADD TO CART
                </span>
              </div>
            </div>
          </div>
          <div className="flex items-center gap-1 mt-2">
            <div className="w-1.5 h-1.5 rounded-full" style={{ background: "#f59e0b", boxShadow: "0 0 4px #f59e0b" }} />
            <span style={{ fontSize: 9, color: "#fde68a", fontFamily: "var(--font-geist), sans-serif" }}>
              Live storefront preview
            </span>
          </div>
        </Panel>
      </div>

      {/* Metafield Output Panel (bottom-right, blurred) */}
      <div
        data-panel-satellite
        className="absolute"
        style={{
          width: 188,
          bottom: 20,
          right: 4,
          transform: "rotate(-3deg)",
          zIndex: 1,
          opacity: 0,
          willChange: "transform",
        }}
      >
        <Panel>
          <PanelHeader color="#34d399" icon={<Database size={11} color="#34d399" />} title="Metafield Output" />
          <div className="flex flex-col gap-1.5 mt-3">
            <MetafieldRow ns="order" keyName="customer" val="Jane Smith" />
            <MetafieldRow ns="order" keyName="company" val="Acme Corp Ltd." />
            <MetafieldRow ns="order" keyName="vat" val="GB123456789" />
          </div>
          <div
            className="flex items-center gap-1.5 mt-2 px-2 py-1 rounded-xs"
            style={{ background: "rgba(52,211,153,0.1)", border: "1px solid rgba(52,211,153,0.2)" }}
          >
            <Check size={10} color="#34d399" />
            <span style={{ fontSize: 9, color: "#6ee7b7", fontFamily: "var(--font-geist), sans-serif" }}>
              Synced to Shopify
            </span>
          </div>
        </Panel>
      </div>

      {/* Connecting Lines SVG overlay */}
      <ConnectingLines />
    </div>
  );
}

/* Sub-components */

function Panel({ children, elevated }: { children: React.ReactNode; elevated?: boolean }) {
  return (
    <div
      style={{
        background: elevated
          ? "linear-gradient(145deg, rgba(20,45,45,1) 0%, rgba(15,38,38,1) 100%)"
          : "linear-gradient(145deg, rgba(18,40,40,0.95) 0%, rgba(14,34,34,0.92) 100%)",
        border: elevated
          ? "1px solid rgba(20,184,166,0.4)"
          : "1px solid rgba(255,255,255,0.12)",
        borderRadius: 2,
        padding: "14px 14px 12px 14px",
        boxShadow: elevated
          ? "0 0 30px rgba(20,184,166,0.15), inset 0 1px 0 rgba(255,255,255,0.05)"
          : "inset 0 1px 0 rgba(255,255,255,0.04)",
      }}
    >
      {children}
    </div>
  );
}

function PanelHeader({ color, icon, title }: { color: string; icon: React.ReactNode; title: string }) {
  return (
    <div className="flex items-center gap-2">
      <div
        style={{
          width: 22,
          height: 22,
          borderRadius: 2,
          background: `${color}22`,
          border: `1px solid ${color}55`,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          flexShrink: 0,
        }}
      >
        {icon}
      </div>
      <span
        style={{
          fontSize: 10.5,
          color: "#e2e8f0",
          fontFamily: "var(--font-geist), sans-serif",
          fontWeight: 600,
        }}
      >
        {title}
      </span>
    </div>
  );
}

function FormField({
  label,
  type,
  value,
  active,
}: {
  label: string;
  type: "text" | "textarea" | "dropdown" | "radio";
  value?: string;
  active?: boolean;
}) {
  return (
    <div>
      <div
        style={{
          fontSize: 8.5,
          color: "#94a3b8",
          fontFamily: "var(--font-geist), sans-serif",
          marginBottom: 3,
          fontWeight: 500,
        }}
      >
        {label}
      </div>
      {type === "radio" ? (
        <div className="flex gap-2">
          {["Gold", "Silver", "Rose"].map((opt) => (
            <div key={opt} className="flex items-center gap-1">
              <div
                style={{
                  width: 8,
                  height: 8,
                  borderRadius: "50%",
                  border: opt === "Gold" ? "2px solid #14b8a6" : "1.5px solid rgba(255,255,255,0.2)",
                  background: opt === "Gold" ? "rgba(20,184,166,0.2)" : "transparent",
                }}
              />
              <span style={{ fontSize: 8, color: "#94a3b8", fontFamily: "var(--font-geist), sans-serif" }}>
                {opt}
              </span>
            </div>
          ))}
        </div>
      ) : (
        <div
          style={{
            background: active ? "rgba(20,184,166,0.1)" : "rgba(255,255,255,0.05)",
            border: active ? "1px solid rgba(20,184,166,0.4)" : "1px solid rgba(255,255,255,0.08)",
            borderRadius: 2,
            padding: "5px 8px",
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
          }}
        >
          <span
            style={{
              fontSize: 9.5,
              color: value ? "#e2e8f0" : "#475569",
              fontFamily: "var(--font-geist), sans-serif",
            }}
          >
            {value || (type === "textarea" ? "Enter text..." : type === "dropdown" ? "Select..." : "")}
          </span>
          {type === "dropdown" && (
            <ChevronDown size={8} color="#64748b" />
          )}
        </div>
      )}
    </div>
  );
}

function ConditionRow({ label, value }: { label: string; value: string }) {
  return (
    <div
      className="flex items-center justify-between rounded-xs px-2 py-1"
      style={{ background: "rgba(255,255,255,0.04)", border: "1px solid rgba(255,255,255,0.07)" }}
    >
      <span style={{ fontSize: 8.5, color: "#94a3b8", fontFamily: "var(--font-geist), sans-serif" }}>
        {label}
      </span>
      <span
        style={{
          fontSize: 8.5,
          color: "#5eead4",
          fontFamily: "var(--font-geist), sans-serif",
          fontWeight: 600,
        }}
      >
        {value}
      </span>
    </div>
  );
}

function MetafieldRow({ ns, keyName, val }: { ns: string; keyName: string; val: string }) {
  return (
    <div
      className="flex items-center gap-1 rounded-xs px-1.5 py-1"
      style={{ background: "rgba(52,211,153,0.06)", border: "1px solid rgba(52,211,153,0.12)" }}
    >
      <span style={{ fontSize: 8, color: "#6ee7b7", fontFamily: "monospace" }}>{ns}.{keyName}</span>
      <span style={{ fontSize: 8, color: "#475569" }}>→</span>
      <span style={{ fontSize: 8, color: "#e2e8f0", fontFamily: "monospace" }}>{val}</span>
    </div>
  );
}

function Tag({ label }: { label: string }) {
  return (
    <div
      className="rounded-xs px-1.5 py-0.5"
      style={{ background: "rgba(99,102,241,0.15)", border: "1px solid rgba(99,102,241,0.3)" }}
    >
      <span style={{ fontSize: 8, color: "#a5b4fc", fontFamily: "var(--font-geist), sans-serif" }}>
        {label}
      </span>
    </div>
  );
}

function ConnectingLines() {
  return (
    <svg
      className="absolute inset-0 pointer-events-none"
      width="100%"
      height="100%"
      viewBox="0 0 520 520"
      preserveAspectRatio="xMidYMid meet"
      style={{ zIndex: 5 }}
    >
      <defs>
        <linearGradient id="lineGrad1" x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stopColor="#14b8a6" stopOpacity="0" />
          <stop offset="50%" stopColor="#14b8a6" stopOpacity="0.6" />
          <stop offset="100%" stopColor="#14b8a6" stopOpacity="0" />
        </linearGradient>
        <linearGradient id="lineGrad2" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#6366f1" stopOpacity="0" />
          <stop offset="50%" stopColor="#6366f1" stopOpacity="0.5" />
          <stop offset="100%" stopColor="#6366f1" stopOpacity="0" />
        </linearGradient>
        <linearGradient id="lineGrad3" x1="100%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#34d399" stopOpacity="0" />
          <stop offset="50%" stopColor="#34d399" stopOpacity="0.5" />
          <stop offset="100%" stopColor="#34d399" stopOpacity="0" />
        </linearGradient>
      </defs>

      {/* Line: conditional logic → main panel */}
      <path
        data-connect-line
        d="M 170 120 Q 210 140 230 180"
        stroke="url(#lineGrad1)"
        strokeWidth="1.2"
        fill="none"
        strokeDasharray="4 3"
        opacity="0"
      />
      {/* Line: file upload → main panel */}
      <path
        data-connect-line
        d="M 178 370 Q 210 360 232 320"
        stroke="url(#lineGrad2)"
        strokeWidth="1.2"
        fill="none"
        strokeDasharray="4 3"
        opacity="0"
      />
      {/* Line: main panel → preview */}
      <path
        data-connect-line
        d="M 348 200 Q 370 180 390 160"
        stroke="url(#lineGrad1)"
        strokeWidth="1.2"
        fill="none"
        strokeDasharray="4 3"
        opacity="0"
      />
      {/* Line: main panel → metafield output */}
      <path
        data-connect-line
        d="M 348 330 Q 372 360 390 370"
        stroke="url(#lineGrad3)"
        strokeWidth="1.2"
        fill="none"
        strokeDasharray="4 3"
        opacity="0"
      />

      {/* Glowing nodes */}
      <Node cx={170} cy={120} color="#14b8a6" />
      <Node cx={230} cy={180} color="#14b8a6" />
      <Node cx={178} cy={370} color="#6366f1" />
      <Node cx={232} cy={322} color="#6366f1" />
      <Node cx={348} cy={200} color="#14b8a6" />
      <Node cx={390} cy={160} color="#f59e0b" />
      <Node cx={348} cy={330} color="#34d399" />
      <Node cx={390} cy={370} color="#34d399" />
    </svg>
  );
}

function Node({ cx, cy, color }: { cx: number; cy: number; color: string }) {
  return (
    <g data-connect-node>
      <circle cx={cx} cy={cy} r={4} fill={color} opacity={0.3} />
      <circle cx={cx} cy={cy} r={2} fill={color} opacity={0.8} />
      <circle cx={cx} cy={cy} r={1} fill="#fff" opacity={0.9} />
    </g>
  );
}
