"use client";

import { useState } from "react";
import Image from "next/image";
import {
  BarChart3,
  MousePointerClick,
  MousePointer2,
  FileText,
  LogOut,
  DollarSign,
  KeyRound,
  FileSpreadsheet,
  Gauge,
  LayoutTemplate,
  Tags,
  MessageSquare,
  Inbox,
  LayoutGrid,
  Puzzle,
  Palette,
  Send,
  Hammer,
  ScanSearch,
  ChevronDown,
  type LucideIcon,
} from "lucide-react";
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet";
import type { AdminTab } from "./types";

interface AdminSidebarProps {
  activeTab: AdminTab;
  sidebarOpen: boolean;
  /** Desktop only: the panel is hidden and the page takes the full width. */
  collapsed: boolean;
  onTabChange: (tab: AdminTab) => void;
  onCloseSidebar: () => void;
  onLogout: () => void;
}

export const NAV: {
  group: string;
  icon: LucideIcon;
  items: { tab: AdminTab; label: string; icon: LucideIcon }[];
}[] = [
  {
    group: "Leads",
    icon: Inbox,
    items: [
      { tab: "dashboard", label: "Overview", icon: BarChart3 },
      { tab: "hero", label: "CTA form", icon: MousePointerClick },
      { tab: "contact", label: "Contact form", icon: FileText },
      { tab: "pricing", label: "Pricing form", icon: DollarSign },
    ],
  },
  {
    group: "Outreach",
    icon: Send,
    items: [
      { tab: "outreach", label: "Site builder", icon: Hammer },
      { tab: "ai-readiness", label: "AI readiness", icon: ScanSearch },
    ],
  },
  {
    group: "Apps",
    icon: LayoutGrid,
    items: [
      { tab: "optimizer", label: "Product Optimizer", icon: FileSpreadsheet },
      { tab: "audits", label: "Store Audit", icon: Gauge },
    ],
  },
  {
    group: "Plugins",
    icon: Puzzle,
    items: [{ tab: "feedback", label: "Uninstall feedback", icon: MessageSquare }],
  },
  {
    group: "Themes",
    icon: Palette,
    items: [
      { tab: "themes", label: "Catalog", icon: LayoutTemplate },
      { tab: "theme-categories", label: "Categories", icon: Tags },
      { tab: "theme-cursor", label: "Premium cursor", icon: MousePointer2 },
      { tab: "licenses", label: "Licenses", icon: KeyRound },
    ],
  },
];

const FOCUS = "focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ops-ink/25";

export default function AdminSidebar({
  activeTab,
  sidebarOpen,
  collapsed,
  onTabChange,
  onCloseSidebar,
  onLogout,
}: AdminSidebarProps) {
  const [closedGroups, setClosedGroups] = useState<Set<string>>(new Set());

  const toggleGroup = (group: string) =>
    setClosedGroups((current) => {
      const next = new Set(current);
      if (!next.delete(group)) next.add(group);
      return next;
    });

  const content = (
    <div className="flex h-full flex-col bg-zinc-50 text-ops-ink">
      <div className="flex items-center gap-2.5 px-5 pb-5 pt-5">
        <Image src="/icon.svg" alt="" width={26} height={26} unoptimized />
        <p className="text-[17px] font-semibold tracking-tight">NAVEGaid Admin</p>
      </div>

      <nav className="flex-1 overflow-y-auto px-3 pb-4" aria-label="Admin navigation">
        <ul className="space-y-1">
          {NAV.map(({ group, icon: GroupIcon, items }) => {
            const open = !closedGroups.has(group);
            const current = items.some((item) => item.tab === activeTab);
            const listId = `admin-nav-${group.toLowerCase()}`;
            return (
              <li key={group}>
                <button
                  type="button"
                  aria-expanded={open}
                  aria-controls={listId}
                  onClick={() => toggleGroup(group)}
                  className={`flex w-full items-center gap-3 rounded-lg px-2.5 py-2 text-left text-[15px] transition-colors hover:bg-ops-ink/[0.04] ${FOCUS} ${
                    current ? "text-ops-ink" : "text-ops-muted hover:text-ops-ink"
                  }`}
                >
                  <GroupIcon className="h-[18px] w-[18px] shrink-0" strokeWidth={1.75} />
                  <span className="flex-1">{group}</span>
                  <ChevronDown
                    aria-hidden
                    className={`h-4 w-4 shrink-0 transition-transform duration-200 ${open ? "" : "-rotate-90"}`}
                  />
                </button>
                {open && (
                  <ul id={listId} className="mb-1 ml-[19px] mt-0.5 space-y-0.5 border-l border-ops-line pl-2">
                    {items.map(({ tab, label, icon: Icon }) => {
                      const active = activeTab === tab;
                      return (
                        <li key={tab}>
                          <button
                            type="button"
                            aria-current={active ? "page" : undefined}
                            onClick={() => {
                              onTabChange(tab);
                              onCloseSidebar();
                            }}
                            className={`flex w-full items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-left text-[15px] transition-colors ${FOCUS} ${
                              active
                                ? "bg-ops-ink/[0.06] font-medium text-ops-ink"
                                : "text-ops-ink/70 hover:bg-ops-ink/[0.04] hover:text-ops-ink"
                            }`}
                          >
                            <Icon className="h-4 w-4 shrink-0" strokeWidth={1.75} />
                            {label}
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </li>
            );
          })}
        </ul>
      </nav>

      <div className="border-t border-ops-line p-3">
        <button
          type="button"
          onClick={onLogout}
          className={`flex w-full items-center gap-3 rounded-lg px-2.5 py-2 text-[15px] text-ops-muted transition-colors hover:bg-ops-ink/[0.04] hover:text-ops-ink ${FOCUS}`}
        >
          <LogOut className="h-[18px] w-[18px]" strokeWidth={1.75} />
          Sign out
        </button>
      </div>
    </div>
  );

  return (
    <>
      {/* Fixed, not sticky: dropdowns and dialogs lock scrolling by making <body> its own
          scroll container, which would carry a sticky sidebar off screen. The aside keeps its
          width, so the page reflows while the panel slides away. */}
      <aside
        inert={collapsed}
        className={`hidden shrink-0 motion-safe:transition-[width] motion-safe:duration-200 motion-safe:ease-out lg:block ${
          collapsed ? "w-0" : "w-[272px]"
        }`}
      >
        <div
          className={`fixed inset-y-0 left-0 w-[272px] py-2 pl-2 motion-safe:transition-transform motion-safe:duration-200 motion-safe:ease-out ${
            collapsed ? "-translate-x-full" : ""
          }`}
        >
          <div className="h-full overflow-hidden rounded-xl border border-ops-line shadow-[0_1px_2px_rgba(24,24,27,0.04)]">
            {content}
          </div>
        </div>
      </aside>

      <Sheet
        open={sidebarOpen}
        onOpenChange={(open) => {
          if (!open) onCloseSidebar();
        }}
      >
        <SheetContent side="left" className="w-72 border-0 bg-zinc-50 p-0" aria-describedby={undefined}>
          <SheetTitle className="sr-only">Admin navigation</SheetTitle>
          {content}
        </SheetContent>
      </Sheet>
    </>
  );
}
