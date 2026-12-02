"use client";

import { useRef } from "react";
import { gsap, offscreen } from "@/lib/utils/animation";
import { useGSAP } from "@gsap/react";
import { useInView } from "react-intersection-observer";

export default function MetaflowProductPreview() {
  const sectionRef = useRef<HTMLElement>(null);
  const { ref: inViewRef, inView } = useInView({ threshold: 0.1, triggerOnce: true });

  useGSAP(
    () => {
      if (!inView || !sectionRef.current) return;

      gsap.from(offscreen("[data-pp-heading]"), {
        opacity: 0, y: 30, duration: 0.6, ease: "power3.out",
      });

      const cards = gsap.utils.toArray<HTMLElement>("[data-pp-card]");
      gsap.from(offscreen(cards), {
        opacity: 0, y: 60, duration: 0.8, stagger: 0.18, ease: "power3.out", delay: 0.15,
      });
    },
    { scope: sectionRef, dependencies: [inView] },
  );

  return (
    <section
      id="preview"
      className="py-24 bg-white"
      ref={(el) => { sectionRef.current = el; inViewRef(el); }}
    >
      <div className="max-w-7xl mx-auto px-3 sm:px-6">
        {/* Title */}
        <div data-pp-heading className="text-center mb-16">
          <h2
            className="section-title mb-4 text-titleInk"
          >
            See Metaflow in action
          </h2>
          <p
            className="section-desc text-gray-500 max-w-xl mx-auto font-geist"
            style={{ fontWeight: 400 }}
          >
            From building your first form to reading metafield data across your
            store — all without a single line of code.
          </p>
        </div>

        {/* Cards */}
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-8 items-start">
          <PreviewCard
            badge="Form Builder"
            badgeColor="#0d9488"
            title="Create powerful forms anywhere on your store"
            description="Add fields, configure layouts, and embed forms on any product, cart, or custom page — no theme editing needed."
          >
            <FormBuilderIllustration />
          </PreviewCard>

          <PreviewCard
            badge="Storefront Embed"
            badgeColor="#6366f1"
            title="Embed forms directly on product & cart pages"
            description="Forms appear natively inside your Shopify storefront — no popups, no redirects. Customers fill them in as part of their natural shopping flow."
          >
            <ConditionalLogicIllustration />
          </PreviewCard>

          <PreviewCard
            badge="Metafield Data"
            badgeColor="#f59e0b"
            title="Every response saved directly to Shopify"
            description="Form data is stored as structured metafields on orders or customers — ready for automations, exports, and integrations."
          >
            <MetafieldIllustration />
          </PreviewCard>
        </div>
      </div>
    </section>
  );
}

/* ──────────────────────────────────────────
   Wrapper card
────────────────────────────────────────── */
function PreviewCard({
  badge,
  badgeColor,
  title,
  description,
  children,
}: {
  badge: string;
  badgeColor: string;
  title: string;
  description: string;
  children: React.ReactNode;
}) {
  return (
    <div data-pp-card className="flex flex-col gap-4 group">
      <div
        className="relative overflow-hidden rounded-xs border border-gray-200 shadow-md"
        style={{ height: 280, background: "#f8f8f6" }}
      >
        {children}
      </div>
      <div>
        <div className="flex items-center gap-2 mb-2">
          <span
            className="text-xs px-2.5 py-0.5 rounded-xs font-geist"
            style={{
              background: `${badgeColor}18`,
              color: badgeColor,
              fontWeight: 600,
              border: `1px solid ${badgeColor}33`,
            }}
          >
            {badge}
          </span>
        </div>
        <p
          className="text-bgDark mb-1.5 font-geist"
          style={{ fontWeight: 700, fontSize: 15 }}
        >
          {title}
        </p>
        <p
          className="text-gray-500 font-geist"
          style={{ fontSize: 13.5, lineHeight: 1.6 }}
        >
          {description}
        </p>
      </div>
    </div>
  );
}

/* ──────────────────────────────────────────
   Card 1 — Form Builder
────────────────────────────────────────── */
function FormBuilderIllustration() {
  const fields = [
    { label: "Full Name", type: "Text", icon: <TextIcon />, active: true },
    { label: "Company", type: "Text", icon: <TextIcon />, active: false },
    { label: "VAT Number", type: "Text", icon: <TextIcon />, active: false },
    {
      label: "Order Notes",
      type: "Textarea",
      icon: <TextAreaIcon />,
      active: false,
    },
    {
      label: "Delivery Date",
      type: "Date",
      icon: <DateIcon />,
      active: false,
    },
  ];

  return (
    <div
      className="w-full h-full flex gap-0 overflow-hidden"
      style={{
        fontFamily: "var(--font-geist), sans-serif",
        background: "#f8f8f6",
      }}
    >
      {/* Left sidebar — field palette */}
      <div
        className="flex flex-col shrink-0 h-full"
        style={{
          width: 110,
          borderRight: "1px solid #e5e7eb",
          background: "#f1f3f4",
          padding: "6px 6px",
        }}
      >
        <span
          style={{
            fontSize: 8,
            color: "#9ca3af",
            fontWeight: 600,
            letterSpacing: "0.07em",
            marginBottom: 4,
          }}
        >
          FIELD TYPES
        </span>
        {[
          { label: "Text Input", icon: <TextIconDark /> },
          { label: "Dropdown", icon: <DropdownIconDark /> },
          { label: "Checkbox", icon: <CheckboxIconDark /> },
          { label: "Date", icon: <DateIconDark /> },
          { label: "File Upload", icon: <UploadIconDark /> },
          { label: "Rating", icon: <StarIconDark /> },
        ].map((item) => (
          <div
            key={item.label}
            className="flex items-center gap-1.5 rounded-xs px-2 py-1.5 mb-1 cursor-default"
            style={{ background: "#fff", border: "1px solid #e5e7eb" }}
          >
            {item.icon}
            <span style={{ fontSize: 8.5, color: "#6b7280" }}>
              {item.label}
            </span>
          </div>
        ))}
      </div>

      {/* Center — canvas */}
      <div
        className="flex-1 flex flex-col h-full overflow-hidden"
        style={{ padding: "6px 8px" }}
      >
        {/* Canvas header */}
        <div className="flex items-center justify-between mb-2">
          <span
            style={{
              fontSize: 8.5,
              color: "#0d9488",
              fontWeight: 700,
              letterSpacing: "0.06em",
            }}
          >
            FORM CANVAS
          </span>
          <div
            className="flex items-center gap-1 px-2 py-0.5 rounded-xs"
            style={{
              background: "rgba(13,148,136,0.08)",
              border: "1px solid rgba(13,148,136,0.2)",
            }}
          >
            <div
              className="w-1.5 h-1.5 rounded-full"
              style={{ background: "#059669" }}
            />
            <span style={{ fontSize: 7.5, color: "#059669" }}>
              Auto-save on
            </span>
          </div>
        </div>

        {/* Form name */}
        <div
          className="rounded-xs px-2.5 py-1.5 mb-1.5"
          style={{ background: "#fff", border: "1px solid #e5e7eb" }}
        >
          <span style={{ fontSize: 10, color: "#111827", fontWeight: 600 }}>
            B2B Order Form
          </span>
        </div>

        {/* Fields list */}
        <div className="flex flex-col gap-1 flex-1 overflow-hidden">
          {fields.map((f) => (
            <div
              key={f.label}
              className="flex items-center gap-1.5 rounded-xs px-2 py-1"
              style={{
                background: f.active ? "rgba(13,148,136,0.06)" : "#fff",
                border: f.active
                  ? "1px solid rgba(13,148,136,0.35)"
                  : "1px solid #e5e7eb",
              }}
            >
              <DragHandleDark />
              {f.icon}
              <div className="flex-1 min-w-0">
                <div
                  style={{
                    fontSize: 8.5,
                    color: f.active ? "#0d1f1f" : "#6b7280",
                    fontWeight: f.active ? 600 : 400,
                  }}
                >
                  {f.label}
                </div>
                <div style={{ fontSize: 7.5, color: "#9ca3af" }}>{f.type}</div>
              </div>
              {f.active && (
                <div
                  className="px-1.5 py-0.5 rounded-xs"
                  style={{
                    background: "rgba(13,148,136,0.12)",
                    fontSize: 7,
                    color: "#0d9488",
                    border: "1px solid rgba(13,148,136,0.25)",
                  }}
                >
                  editing
                </div>
              )}
              <span style={{ fontSize: 10, color: "#d1d5db", marginLeft: 2 }}>
                ⋮
              </span>
            </div>
          ))}

          {/* Drop zone */}
          <div
            className="flex items-center justify-center rounded-xs py-1.5 mt-0.5"
            style={{ border: "1.5px dashed #d1d5db", background: "#fafafa" }}
          >
            <span style={{ fontSize: 8, color: "#9ca3af" }}>
              + Drop field here
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ──────────────────────────────────────────
   Card 2 — Storefront Embed
────────────────────────────────────────── */
function ConditionalLogicIllustration() {
  return (
    <div
      className="w-full h-full overflow-hidden"
      style={{
        fontFamily: "var(--font-geist), sans-serif",
        background: "#f8f8f6",
      }}
    >
      {/* Fake browser chrome */}
      <div
        className="flex items-center gap-1.5 px-3 py-1.5"
        style={{ background: "#e8e8e4", borderBottom: "1px solid #d4d4d0" }}
      >
        <div
          className="w-2 h-2 rounded-full"
          style={{ background: "#ff5f57" }}
        />
        <div
          className="w-2 h-2 rounded-full"
          style={{ background: "#febc2e" }}
        />
        <div
          className="w-2 h-2 rounded-full"
          style={{ background: "#28c840" }}
        />
        <div
          className="flex-1 mx-2 rounded-xs px-2 py-0.5 flex items-center gap-1"
          style={{ background: "#fff", border: "1px solid #d1d5db" }}
        >
          <svg width="7" height="7" viewBox="0 0 10 10" fill="none">
            <circle cx="5" cy="5" r="4" stroke="#9ca3af" strokeWidth="1.2" />
            <path
              d="M5 3v2l1.5 1"
              stroke="#9ca3af"
              strokeWidth="1.1"
              strokeLinecap="round"
            />
          </svg>
          <span
            style={{ fontSize: 7.5, color: "#6b7280", fontFamily: "monospace" }}
          >
            mystore.myshopify.com/products/custom-mug
          </span>
        </div>
      </div>

      {/* Product page layout */}
      <div
        className="flex overflow-hidden"
        style={{ height: "calc(100% - 28px)" }}
      >
        {/* Product image column */}
        <div
          className="shrink-0 flex flex-col items-center justify-start gap-1.5"
          style={{ width: 100, borderRight: "1px solid #e5e7eb", padding: "8px 6px" }}
        >
          <div
            className="w-full rounded-xs flex items-center justify-center"
            style={{
              height: 60,
              background: "linear-gradient(135deg, #d1fae5 0%, #a7f3d0 100%)",
              border: "1px solid #6ee7b7",
            }}
          >
            <svg width="28" height="28" viewBox="0 0 32 32" fill="none">
              <path
                d="M8 24s1-3 8-3 8 3 8 3"
                stroke="#059669"
                strokeWidth="1.5"
                strokeLinecap="round"
              />
              <circle cx="16" cy="13" r="5" stroke="#059669" strokeWidth="1.5" />
              <rect
                x="4"
                y="4"
                width="24"
                height="24"
                rx="4"
                stroke="#059669"
                strokeWidth="1.5"
              />
            </svg>
          </div>
          {/* Thumbnails */}
          <div className="flex gap-1">
            {["#d1fae5", "#dbeafe", "#fef3c7"].map((bg, i) => (
              <div
                key={i}
                className="rounded-xs"
                style={{
                  width: 20,
                  height: 20,
                  background: bg,
                  border:
                    i === 0 ? "1.5px solid #059669" : "1px solid #e5e7eb",
                }}
              />
            ))}
          </div>
          {/* Product info */}
          <div className="w-full">
            <div
              className="rounded-xs mb-1"
              style={{ height: 6, width: "90%", background: "#1f2937" }}
            />
            <div
              className="rounded-xs mb-1.5"
              style={{ height: 5, width: "60%", background: "#d1d5db" }}
            />
            <div
              className="rounded-xs"
              style={{
                height: 8,
                width: "50%",
                background: "#065f46",
                borderRadius: 2,
              }}
            />
          </div>
        </div>

        {/* Right column — form embed */}
        <div className="flex-1 overflow-hidden flex flex-col" style={{ padding: "8px 10px 6px" }}>
          {/* Embed label */}
          <div className="flex items-center gap-1.5 mb-1">
            <div className="flex-1 h-px" style={{ background: "#e5e7eb" }} />
            <div
              className="flex items-center gap-1 px-2 py-0.5 rounded-xs"
              style={{
                background: "rgba(99,102,241,0.1)",
                border: "1px solid rgba(99,102,241,0.25)",
              }}
            >
              <svg width="8" height="8" viewBox="0 0 10 10" fill="none">
                <path
                  d="M3 2L1 5l2 3M7 2l2 3-2 3"
                  stroke="#6366f1"
                  strokeWidth="1.2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
              <span
                style={{
                  fontSize: 7.5,
                  color: "#6366f1",
                  fontWeight: 700,
                  letterSpacing: "0.05em",
                }}
              >
                METAFLOW FORM
              </span>
            </div>
            <div className="flex-1 h-px" style={{ background: "#e5e7eb" }} />
          </div>

          {/* Embedded form fields */}
          <div className="flex flex-col gap-1.5">
            <StorefrontField
              label="Your Name"
              placeholder="Jane Smith"
              filled
            />
            <StorefrontField label="Company" placeholder="Acme Corp Ltd." />

            <div className="flex gap-2">
              <div className="flex-1 min-w-0">
                <StorefrontField
                  label="VAT Number"
                  placeholder="GB123456789"
                />
              </div>
              <div className="flex-1 min-w-0">
                <StorefrontField
                  label="PO Reference"
                  placeholder="PO-2026-004"
                />
              </div>
            </div>

            <StorefrontField
              label="Order Notes"
              placeholder="Any special instructions..."
              textarea
            />
          </div>

          {/* Add to cart button */}
          <div
            className="w-full rounded-xs flex items-center justify-center gap-2 mt-auto"
            style={{
              background: "linear-gradient(90deg, #065f46, #059669)",
              padding: "6px 0",
              cursor: "default",
            }}
          >
            <svg width="11" height="11" viewBox="0 0 14 14" fill="none">
              <path
                d="M1 1h2l1.5 7h7l1-4H4"
                stroke="#fff"
                strokeWidth="1.3"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <circle cx="6" cy="12" r="1" fill="#fff" />
              <circle cx="11" cy="12" r="1" fill="#fff" />
            </svg>
            <span
              style={{
                fontSize: 9.5,
                color: "#fff",
                fontWeight: 700,
                letterSpacing: "0.05em",
              }}
            >
              ADD TO CART
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}

function StorefrontField({
  label,
  placeholder,
  filled,
  textarea,
}: {
  label: string;
  placeholder: string;
  filled?: boolean;
  textarea?: boolean;
}) {
  return (
    <div className="min-w-0">
      <div
        style={{
          fontSize: 8,
          color: "#374151",
          fontWeight: 600,
          marginBottom: 3,
          fontFamily: "var(--font-geist), sans-serif",
          lineHeight: 1.2,
        }}
      >
        {label}
      </div>
      <div
        className="w-full rounded-xs"
        style={{
          background: filled ? "#f0fdf4" : "#fff",
          border: filled ? "1px solid #6ee7b7" : "1px solid #d1d5db",
          padding: textarea ? "5px 8px" : "4px 8px",
          height: textarea ? 24 : "auto",
        }}
      >
        <span
          className="block truncate"
          style={{
            fontSize: 8.5,
            color: filled ? "#065f46" : "#9ca3af",
            fontFamily: "var(--font-geist), sans-serif",
            lineHeight: 1.3,
          }}
        >
          {placeholder}
        </span>
      </div>
    </div>
  );
}

/* ──────────────────────────────────────────
   Card 3 — Metafield Data
────────────────────────────────────────── */
function MetafieldIllustration() {
  const orderRows = [
    { key: "order.b2b.company", value: "Acme Corp Ltd.", type: "text" },
    { key: "order.b2b.vat", value: "GB123456789", type: "text" },
  ];
  const customerRows = [
    { key: "customer.profile.tier", value: "Gold", type: "text" },
  ];

  return (
    <div
      className="w-full h-full flex flex-col overflow-hidden"
      style={{
        fontFamily: "var(--font-geist), sans-serif",
        background: "#f8f8f6",
      }}
    >
      {/* Fake browser chrome */}
      <div
        className="flex items-center gap-1.5 px-3 py-1.5"
        style={{ background: "#e8e8e4", borderBottom: "1px solid #d4d4d0" }}
      >
        <div
          className="w-2 h-2 rounded-full"
          style={{ background: "#ff5f57" }}
        />
        <div
          className="w-2 h-2 rounded-full"
          style={{ background: "#febc2e" }}
        />
        <div
          className="w-2 h-2 rounded-full"
          style={{ background: "#28c840" }}
        />
        <div
          className="flex-1 mx-2 rounded-xs px-2 py-0.5 flex items-center gap-1"
          style={{ background: "#fff", border: "1px solid #d1d5db" }}
        >
          <span
            style={{ fontSize: 7.5, color: "#6b7280", fontFamily: "monospace" }}
          >
            admin.shopify.com / orders / 1082
          </span>
        </div>
      </div>

      <div className="flex-1 overflow-hidden flex flex-col p-2 gap-1.5">
        {/* Page title row */}
        <div className="flex items-center justify-between">
          <div>
            <div className="flex items-center gap-1.5 mb-0.5">
              <span
                style={{ fontSize: 11, color: "#111827", fontWeight: 700 }}
              >
                Order #1082
              </span>
              <span
                className="px-1.5 py-0.5 rounded-xs"
                style={{
                  fontSize: 7.5,
                  background: "#dcfce7",
                  color: "#15803d",
                  fontWeight: 600,
                }}
              >
                Paid
              </span>
            </div>
            <span style={{ fontSize: 8, color: "#9ca3af" }}>
              jane@acme.com · Acme Corp Ltd.
            </span>
          </div>
          <div
            className="flex items-center gap-1 px-2 py-1 rounded-xs"
            style={{ background: "#f0fdf4", border: "1px solid #bbf7d0" }}
          >
            <div
              className="w-1.5 h-1.5 rounded-full"
              style={{ background: "#22c55e" }}
            />
            <span
              style={{ fontSize: 7.5, color: "#15803d", fontWeight: 600 }}
            >
              Synced
            </span>
          </div>
        </div>

        {/* Metafields — B2B Fields section */}
        <div
          className="rounded-xs overflow-hidden"
          style={{ border: "1px solid #e5e7eb" }}
        >
          <div
            className="flex items-center gap-2 px-2.5 py-1.5"
            style={{
              background: "#f9fafb",
              borderBottom: "1px solid #e5e7eb",
            }}
          >
            <OrderIconLight />
            <span
              style={{ fontSize: 9, color: "#374151", fontWeight: 700 }}
            >
              Metaflow · B2B Fields
            </span>
            <span
              className="ml-auto px-1.5 py-0.5 rounded-xs"
              style={{
                fontSize: 7.5,
                background: "#e0f2fe",
                color: "#0369a1",
                border: "1px solid #bae6fd",
              }}
            >
              4 fields
            </span>
          </div>
          {orderRows.map((row, i) => (
            <div
              key={row.key}
              className="flex items-center gap-2 px-2.5 py-1.5"
              style={{
                background: i % 2 === 0 ? "#fff" : "#fafafa",
                borderBottom:
                  i < orderRows.length - 1
                    ? "1px solid #f3f4f6"
                    : "none",
              }}
            >
              <div className="flex flex-col flex-1 min-w-0">
                <span
                  style={{
                    fontSize: 7.5,
                    color: "#9ca3af",
                    fontFamily: "monospace",
                  }}
                >
                  {row.key}
                </span>
                <span
                  style={{
                    fontSize: 9,
                    color: "#111827",
                    fontFamily: "monospace",
                    fontWeight: 500,
                    overflow: "hidden",
                    textOverflow: "ellipsis",
                    whiteSpace: "nowrap",
                  }}
                >
                  {row.value}
                </span>
              </div>
              <span
                className="shrink-0 px-1.5 py-0.5 rounded-xs"
                style={{
                  fontSize: 7,
                  color: "#6b7280",
                  background: "#f3f4f6",
                  border: "1px solid #e5e7eb",
                  fontFamily: "monospace",
                }}
              >
                {row.type}
              </span>
            </div>
          ))}
        </div>

        {/* Metafields — Customer Profile section */}
        <div
          className="rounded-xs overflow-hidden"
          style={{ border: "1px solid #e5e7eb" }}
        >
          <div
            className="flex items-center gap-2 px-2.5 py-1.5"
            style={{
              background: "#f9fafb",
              borderBottom: "1px solid #e5e7eb",
            }}
          >
            <CustomerIconLight />
            <span
              style={{ fontSize: 9, color: "#374151", fontWeight: 700 }}
            >
              Customer · Profile
            </span>
            <span
              className="ml-auto px-1.5 py-0.5 rounded-xs"
              style={{
                fontSize: 7.5,
                background: "#fef3c7",
                color: "#92400e",
                border: "1px solid #fde68a",
              }}
            >
              2 fields
            </span>
          </div>
          {customerRows.map((row, i) => (
            <div
              key={row.key}
              className="flex items-center gap-2 px-2.5 py-1.5"
              style={{
                background: i % 2 === 0 ? "#fff" : "#fafafa",
                borderBottom:
                  i < customerRows.length - 1
                    ? "1px solid #f3f4f6"
                    : "none",
              }}
            >
              <div className="flex flex-col flex-1 min-w-0">
                <span
                  style={{
                    fontSize: 7.5,
                    color: "#9ca3af",
                    fontFamily: "monospace",
                  }}
                >
                  {row.key}
                </span>
                <span
                  style={{
                    fontSize: 9,
                    color: "#111827",
                    fontFamily: "monospace",
                    fontWeight: 500,
                  }}
                >
                  {row.value}
                </span>
              </div>
              <span
                className="shrink-0 px-1.5 py-0.5 rounded-xs"
                style={{
                  fontSize: 7,
                  color: "#6b7280",
                  background: "#f3f4f6",
                  border: "1px solid #e5e7eb",
                  fontFamily: "monospace",
                }}
              >
                {row.type}
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

/* ── Icons ── */

function TextIcon() {
  return (
    <svg width="10" height="10" viewBox="0 0 12 12" fill="none">
      <path
        d="M2 3h8M2 6h6M2 9h4"
        stroke="#5eead4"
        strokeWidth="1.3"
        strokeLinecap="round"
      />
    </svg>
  );
}

function TextAreaIcon() {
  return (
    <svg width="10" height="10" viewBox="0 0 12 12" fill="none">
      <rect
        x="1.5"
        y="2"
        width="9"
        height="8"
        rx="1.5"
        stroke="#5eead4"
        strokeWidth="1.2"
      />
      <path
        d="M3.5 4.5h5M3.5 6.5h5M3.5 8.5h2.5"
        stroke="#5eead4"
        strokeWidth="1"
        strokeLinecap="round"
      />
    </svg>
  );
}

function DateIcon() {
  return (
    <svg width="10" height="10" viewBox="0 0 12 12" fill="none">
      <rect
        x="1.5"
        y="2.5"
        width="9"
        height="8"
        rx="1.5"
        stroke="#5eead4"
        strokeWidth="1.2"
      />
      <path
        d="M4 1.5v2M8 1.5v2M1.5 5.5h9"
        stroke="#5eead4"
        strokeWidth="1.1"
        strokeLinecap="round"
      />
    </svg>
  );
}

function TextIconDark() {
  return (
    <svg width="10" height="10" viewBox="0 0 12 12" fill="none">
      <path
        d="M2 3h8M2 6h6M2 9h4"
        stroke="#0d9488"
        strokeWidth="1.3"
        strokeLinecap="round"
      />
    </svg>
  );
}

function DropdownIconDark() {
  return (
    <svg width="10" height="10" viewBox="0 0 12 12" fill="none">
      <rect
        x="1.5"
        y="3"
        width="9"
        height="6"
        rx="1.5"
        stroke="#0d9488"
        strokeWidth="1.2"
      />
      <path
        d="M8 5.5L6 7.5L4 5.5"
        stroke="#0d9488"
        strokeWidth="1.1"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function CheckboxIconDark() {
  return (
    <svg width="10" height="10" viewBox="0 0 12 12" fill="none">
      <rect
        x="1.5"
        y="1.5"
        width="9"
        height="9"
        rx="2"
        stroke="#0d9488"
        strokeWidth="1.2"
      />
      <path
        d="M3.5 6l2 2 3-3"
        stroke="#0d9488"
        strokeWidth="1.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function DateIconDark() {
  return (
    <svg width="10" height="10" viewBox="0 0 12 12" fill="none">
      <rect
        x="1.5"
        y="2.5"
        width="9"
        height="8"
        rx="1.5"
        stroke="#0d9488"
        strokeWidth="1.2"
      />
      <path
        d="M4 1.5v2M8 1.5v2M1.5 5.5h9"
        stroke="#0d9488"
        strokeWidth="1.1"
        strokeLinecap="round"
      />
    </svg>
  );
}

function UploadIconDark() {
  return (
    <svg width="10" height="10" viewBox="0 0 12 12" fill="none">
      <path
        d="M6 8V4M4 6l2-2 2 2"
        stroke="#0d9488"
        strokeWidth="1.3"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M2 10h8"
        stroke="#0d9488"
        strokeWidth="1.2"
        strokeLinecap="round"
      />
    </svg>
  );
}

function StarIconDark() {
  return (
    <svg width="10" height="10" viewBox="0 0 12 12" fill="none">
      <path
        d="M6 1.5l1.2 3.6H11L8.2 7.2l1 3.3L6 8.7l-3.2 1.8 1-3.3L1 5.1h3.8L6 1.5z"
        stroke="#0d9488"
        strokeWidth="1.1"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function DragHandleDark() {
  return (
    <svg
      width="8"
      height="10"
      viewBox="0 0 8 10"
      fill="none"
      className="shrink-0"
    >
      <circle cx="2" cy="2.5" r="1" fill="#0d9488" />
      <circle cx="6" cy="2.5" r="1" fill="#0d9488" />
      <circle cx="2" cy="5" r="1" fill="#0d9488" />
      <circle cx="6" cy="5" r="1" fill="#0d9488" />
      <circle cx="2" cy="7.5" r="1" fill="#0d9488" />
      <circle cx="6" cy="7.5" r="1" fill="#0d9488" />
    </svg>
  );
}

function OrderIconLight() {
  return (
    <svg width="11" height="11" viewBox="0 0 12 12" fill="none">
      <rect
        x="1.5"
        y="1"
        width="9"
        height="10"
        rx="1.5"
        stroke="#14b8a6"
        strokeWidth="1.2"
      />
      <path
        d="M3.5 4h5M3.5 6.5h5M3.5 9h3"
        stroke="#14b8a6"
        strokeWidth="1.1"
        strokeLinecap="round"
      />
    </svg>
  );
}

function CustomerIconLight() {
  return (
    <svg width="11" height="11" viewBox="0 0 12 12" fill="none">
      <circle cx="6" cy="4" r="2.2" stroke="#f59e0b" strokeWidth="1.2" />
      <path
        d="M1.5 10.5c0-2.2 2-4 4.5-4s4.5 1.8 4.5 4"
        stroke="#f59e0b"
        strokeWidth="1.2"
        strokeLinecap="round"
      />
    </svg>
  );
}
