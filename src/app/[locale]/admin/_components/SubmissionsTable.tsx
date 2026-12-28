"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import { useSearchParams, useRouter, usePathname } from "next/navigation";
import {
  ArrowDownWideNarrow,
  ArrowUpNarrowWide,
  ChevronLeft,
  ChevronRight,
  X,
  Mail,
  CheckCircle,
  ExternalLink,
  RefreshCw,
  PanelLeft,
  Download,
  Mail as MailIcon,
  MailOpen,
} from "lucide-react";

import type { Submission, ListStats, AdminTab } from "./types";
import { formatDate, formatStatus, TAB_META } from "./types";
import { escapeCSVField } from "@/lib/utils/submissionsQuery";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import AdminSidebar, { NAV } from "./AdminSidebar";
import DashboardOverview from "./DashboardOverview";
import SubmissionsStats from "./SubmissionsStats";
import SubmissionsFilters from "./SubmissionsFilters";
import BulkActionToolbar from "./BulkActionToolbar";
import DetailModal from "./DetailModal";
import LicensesPanel from "./LicensesPanel";
import PremiumCursorPanel from "./PremiumCursorPanel";
import ThemesPanel from "./ThemesPanel";
import CategoriesPanel from "./CategoriesPanel";
import { OptimizerPanel, PluginFeedbackPanel, StoreAuditPanel } from "./AppsPanels";
import { OutreachPanel } from "./OutreachPanel";
import { AiReadinessPanel } from "./AiReadinessPanel";
import { Skeleton } from "./Skeleton";

interface SubmissionsTableProps {
  onLogout: () => void;
}

const VALID_TABS: AdminTab[] = ["dashboard", "hero", "contact", "pricing", "themes", "theme-categories", "theme-cursor", "licenses", "optimizer", "audits", "feedback", "outreach", "ai-readiness"];

function tabToCollectionType(tab: AdminTab): "hero" | "contact" | "pricing" {
  if (tab === "contact") return "contact";
  if (tab === "pricing") return "pricing";
  return "hero";
}
const VALID_STATUSES = [
  "all",
  "sent",
  "queued",
  "queued_for_retry",
  "failed",
  "archived",
];
const VALID_READ_FILTERS = ["all", "unread", "read"];

const SIDEBAR_STORAGE_KEY = "admin_sidebar_collapsed";

/** Public pages the app tabs link to from the page header. */
const PUBLIC_PAGES: Partial<Record<AdminTab, { href: string; label: string }>> = {
  optimizer: { href: "/en/apps/product-optimizer", label: "Open the public tool" },
  audits: { href: "/en/apps/shopify-qa-scanner", label: "Open the public audit" },
};

const ICON_BUTTON =
  "grid h-9 w-9 place-items-center rounded-lg text-ops-ink/70 transition-colors hover:bg-ops-ink/[0.05] hover:text-ops-ink focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ops-ink/25";

export default function SubmissionsTable({ onLogout }: SubmissionsTableProps) {
  const PAGE_SIZE = 20;
  const searchParams = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const isInitialMount = useRef(true);

  // Initialize state from URL search params
  const [activeTab, setActiveTab] = useState<AdminTab>(() => {
    const tab = searchParams.get("tab");
    return VALID_TABS.includes(tab as AdminTab)
      ? (tab as AdminTab)
      : "dashboard";
  });
  const [submissions, setSubmissions] = useState<Submission[]>([]);
  const [stats, setStats] = useState<ListStats>({
    total: 0,
    sent: 0,
    pending: 0,
    failed: 0,
    unread: 0,
  });
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");
  const [page, setPage] = useState(() => {
    const p = parseInt(searchParams.get("page") || "1", 10);
    return isNaN(p) || p < 1 ? 1 : p;
  });
  const [totalPages, setTotalPages] = useState(1);
  const [statusFilter, setStatusFilter] = useState(() => {
    const s = searchParams.get("status");
    return s && VALID_STATUSES.includes(s) ? s : "all";
  });
  const [readFilter, setReadFilter] = useState(() => {
    const r = searchParams.get("read");
    return r && VALID_READ_FILTERS.includes(r) ? r : "all";
  });
  const [searchQuery, setSearchQuery] = useState(
    () => searchParams.get("q") || "",
  );
  const [dateFrom, setDateFrom] = useState(
    () => searchParams.get("from") || "",
  );
  const [dateTo, setDateTo] = useState(() => searchParams.get("to") || "");
  const [sortOrder, setSortOrder] = useState<"asc" | "desc">(() =>
    searchParams.get("sort") === "asc" ? "asc" : "desc",
  );
  const [selectedSubmission, setSelectedSubmission] =
    useState<Submission | null>(null);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  // Only mounts after the client-side session check, so storage is safe to read here.
  const [sidebarCollapsed, setSidebarCollapsed] = useState(() => {
    try {
      return localStorage.getItem(SIDEBAR_STORAGE_KEY) === "1";
    } catch {
      return false;
    }
  });
  // Bumped by the header refresh button; every panel refetches when it changes.
  const [refreshToken, setRefreshToken] = useState(0);
  const [retrying, setRetrying] = useState(false);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [bulkActionLoading, setBulkActionLoading] = useState(false);
  const [csrfToken, setCsrfToken] = useState("");
  const [toast, setToast] = useState<{
    message: string;
    type: "success" | "info";
  } | null>(null);
  const [sessionWarning, setSessionWarning] = useState(false);
  // Category the Themes tab opens filtered to (set from the Categories tab).
  const [themeCategoryFilter, setThemeCategoryFilter] = useState("all");

  const fetchIdRef = useRef(0);
  const csrfIntervalRef = useRef<ReturnType<typeof setInterval>>(undefined);
  const searchTimeoutRef = useRef<ReturnType<typeof setTimeout>>(undefined);

  const fetchSubmissions = useCallback(async () => {
    if (activeTab === "dashboard" || activeTab === "themes" || activeTab === "theme-categories" || activeTab === "theme-cursor" || activeTab === "licenses" || activeTab === "optimizer" || activeTab === "audits" || activeTab === "feedback" || activeTab === "outreach" || activeTab === "ai-readiness") return;
    const fetchId = ++fetchIdRef.current;
    setIsLoading(true);
    setError("");

    try {
      const params = new URLSearchParams({
        type: activeTab,
        page: String(page),
        pageSize: String(PAGE_SIZE),
        status: statusFilter,
        sortOrder,
        read: readFilter,
      });
      if (searchQuery) params.set("search", searchQuery);
      if (dateFrom) params.set("dateFrom", dateFrom);
      if (dateTo) params.set("dateTo", dateTo);

      const response = await fetch(`/api/admin/submissions?${params}`, {
        credentials: "same-origin",
      });

      if (fetchId !== fetchIdRef.current) return;

      if (!response.ok) {
        if (response.status === 401) {
          onLogout();
          return;
        }
        const errorData = await response.json().catch(() => null);
        throw new Error(
          errorData?.error || `Request failed (${response.status})`,
        );
      }

      const data = await response.json();
      setSubmissions(data.submissions);
      setStats(data.stats);
      setTotalPages(data.totalPages);
    } catch (err) {
      if (fetchId !== fetchIdRef.current) return;
      setError(err instanceof Error ? err.message : "Unknown error");
    } finally {
      if (fetchId === fetchIdRef.current) {
        setIsLoading(false);
      }
    }
  }, [
    activeTab,
    page,
    statusFilter,
    readFilter,
    searchQuery,
    dateFrom,
    dateTo,
    sortOrder,
    onLogout,
  ]);

  useEffect(() => {
    fetchSubmissions();
  }, [fetchSubmissions, refreshToken]);

  // Fetch CSRF token on mount + refresh every 8 minutes
  useEffect(() => {
    const fetchCsrf = async () => {
      try {
        const res = await fetch("/api/admin/csrf", {
          credentials: "same-origin",
        });
        if (res.ok) {
          const data = await res.json();
          setCsrfToken(data.token);
        }
      } catch {
        // Fail silently — POST requests will get 403 and show error
      }
    };
    fetchCsrf();
    csrfIntervalRef.current = setInterval(fetchCsrf, 480000); // 8 minutes
    return () => {
      if (csrfIntervalRef.current) clearInterval(csrfIntervalRef.current);
    };
  }, []);

  // Session expiry warning (30 min before expiry)
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    const checkSession = async () => {
      try {
        const res = await fetch("/api/admin/session", {
          credentials: "same-origin",
        });
        if (!res.ok) return;
        const data = await res.json();
        if (data.expiresAt) {
          const remaining = data.expiresAt - Date.now();
          const threshold = 30 * 60 * 1000; // 30 minutes
          if (remaining <= threshold) {
            setSessionWarning(true);
          } else {
            timer = setTimeout(
              () => setSessionWarning(true),
              remaining - threshold,
            );
          }
        }
      } catch {
        // Fail silently
      }
    };
    checkSession();
    return () => {
      if (timer) clearTimeout(timer);
    };
  }, []);

  // Clear selection when tab or page changes
  useEffect(() => {
    setSelectedIds(new Set());
  }, [activeTab, page]);

  // Escape key closes sidebar (DetailModal handles its own Escape)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !selectedSubmission && sidebarOpen) {
        setSidebarOpen(false);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [selectedSubmission, sidebarOpen]);

  // Auto-dismiss error after 5 seconds
  useEffect(() => {
    if (!error) return;
    const timer = setTimeout(() => setError(""), 5000);
    return () => clearTimeout(timer);
  }, [error]);

  // Auto-dismiss toast after 4 seconds
  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 4000);
    return () => clearTimeout(timer);
  }, [toast]);

  // Sync state → URL search params (skip initial mount)
  useEffect(() => {
    if (isInitialMount.current) {
      isInitialMount.current = false;
      return;
    }
    const params = new URLSearchParams();
    if (activeTab !== "dashboard") params.set("tab", activeTab);
    if (page > 1) params.set("page", String(page));
    if (statusFilter !== "all") params.set("status", statusFilter);
    if (readFilter !== "all") params.set("read", readFilter);
    if (searchQuery) params.set("q", searchQuery);
    if (sortOrder !== "desc") params.set("sort", sortOrder);
    if (dateFrom) params.set("from", dateFrom);
    if (dateTo) params.set("to", dateTo);

    const search = params.toString();
    const newUrl = search ? `${pathname}?${search}` : pathname;
    router.replace(newUrl, { scroll: false });
  }, [
    activeTab,
    page,
    statusFilter,
    readFilter,
    searchQuery,
    sortOrder,
    dateFrom,
    dateTo,
    pathname,
    router,
  ]);

  const isSubmissionsTab =
    activeTab === "hero" || activeTab === "contact" || activeTab === "pricing";

  const resetPage = useCallback(() => setPage(1), []);

  // Set by the theme editor or the outreach email form while it holds unsaved changes.
  const dirtyRef = useRef(false);
  const handleDirtyChange = useCallback((dirty: boolean) => {
    dirtyRef.current = dirty;
  }, []);

  // Drop the previous tab's rows so its data never flashes under the new title.
  const changeTab = (tab: AdminTab) => {
    if (tab !== activeTab && dirtyRef.current) {
      if (!window.confirm("You have unsaved changes. Leave and discard them?")) return;
      dirtyRef.current = false;
    }
    if (tab !== activeTab) {
      setSubmissions([]);
      setIsLoading(true); // skeleton, not an empty-state flash, until the fetch starts
    }
    setActiveTab(tab);
    resetPage();
  };

  const handleSearchChange = (value: string) => {
    if (searchTimeoutRef.current) clearTimeout(searchTimeoutRef.current);
    searchTimeoutRef.current = setTimeout(() => {
      setSearchQuery(value);
      resetPage();
    }, 300);
  };

  /** Optimistic: flips rows immediately, rolls back if the request fails. */
  const setRead = async (
    ids: string[],
    read: boolean,
    { silent = false }: { silent?: boolean } = {},
  ) => {
    const idSet = new Set(ids);
    const previous = new Map(
      submissions.filter((s) => idSet.has(s.id)).map((s) => [s.id, s.read]),
    );
    const changed = [...previous].filter(([, was]) => was !== read).map(([id]) => id);
    if (changed.length === 0) return;

    const apply = (valueFor: (s: Submission) => boolean) => {
      setSubmissions((list) =>
        list.map((s) => (idSet.has(s.id) ? { ...s, read: valueFor(s) } : s)),
      );
      setSelectedSubmission((cur) =>
        cur && idSet.has(cur.id) ? { ...cur, read: valueFor(cur) } : cur,
      );
    };
    apply(() => read);
    const delta = read ? -changed.length : changed.length;
    setStats((s) => ({ ...s, unread: Math.max(0, s.unread + delta) }));

    try {
      const response = await fetch("/api/admin/submissions/read", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-CSRF-Token": csrfToken,
        },
        body: JSON.stringify({ ids, type: tabToCollectionType(activeTab), read }),
        credentials: "same-origin",
      });
      if (!response.ok) {
        if (response.status === 401) {
          onLogout();
          return;
        }
        const data = await response.json().catch(() => null);
        throw new Error(data?.error || "Could not update read state");
      }
      if (!silent) {
        setToast({
          message:
            ids.length === 1
              ? `Marked as ${read ? "read" : "unread"}`
              : `Marked ${ids.length} as ${read ? "read" : "unread"}`,
          type: "success",
        });
      }
    } catch (err) {
      apply((s) => previous.get(s.id) ?? s.read);
      setStats((s) => ({ ...s, unread: Math.max(0, s.unread - delta) }));
      setError(err instanceof Error ? err.message : "Could not update read state");
    }
  };

  const handleBulkRead = async (read: boolean) => {
    setBulkActionLoading(true);
    await setRead(Array.from(selectedIds), read);
    setSelectedIds(new Set());
    setBulkActionLoading(false);
  };

  // One button: opens the drawer on small screens, hides the panel on desktop.
  const toggleSidebar = () => {
    if (!window.matchMedia("(min-width: 1024px)").matches) {
      setSidebarOpen(true);
      return;
    }
    const next = !sidebarCollapsed;
    setSidebarCollapsed(next);
    try {
      localStorage.setItem(SIDEBAR_STORAGE_KEY, next ? "1" : "0");
    } catch {
      // Storage blocked: the choice lasts until the page reloads.
    }
  };

  const openSubmission = (submission: Submission) => {
    setSelectedSubmission(submission);
    // Opening a message counts as reading it; the modal can undo via "Mark as unread".
    if (!submission.read) void setRead([submission.id], true, { silent: true });
  };

  const handleRetry = async (submissionId: string) => {
    setRetrying(true);
    try {
      const response = await fetch("/api/admin/submissions/retry", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-CSRF-Token": csrfToken,
        },
        body: JSON.stringify({ queueId: submissionId }),
        credentials: "same-origin",
      });
      if (!response.ok) {
        const data = await response.json().catch(() => null);
        throw new Error(data?.error || "Retry failed");
      }
      setSelectedSubmission(null);
      fetchSubmissions();
      setToast({ message: "Submission queued for retry", type: "success" });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Retry failed");
    } finally {
      setRetrying(false);
    }
  };

  const handleBulkRetry = async () => {
    const failedIds = submissions
      .filter((s) => selectedIds.has(s.id) && s.status === "failed")
      .map((s) => s.id);
    if (failedIds.length === 0) {
      setError("No failed submissions selected to retry");
      return;
    }
    setBulkActionLoading(true);
    try {
      const response = await fetch("/api/admin/submissions/retry", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-CSRF-Token": csrfToken,
        },
        body: JSON.stringify({ queueIds: failedIds }),
        credentials: "same-origin",
      });
      if (!response.ok) {
        const data = await response.json().catch(() => null);
        throw new Error(data?.error || "Bulk retry failed");
      }
      const result = await response.json();
      setSelectedIds(new Set());
      fetchSubmissions();
      if (result.failed > 0) {
        setError(
          `Retried ${result.retried}, failed ${result.failed}: ${result.errors?.[0] || ""}`,
        );
      } else {
        setToast({
          message: `Retried ${result.retried} submission(s)`,
          type: "success",
        });
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Bulk retry failed");
    } finally {
      setBulkActionLoading(false);
    }
  };

  const handleBulkDelete = async () => {
    const count = selectedIds.size;
    if (count === 0) return;
    if (
      !window.confirm(
        `Archive ${count} submission(s)? They can be viewed later via the "Archived" status filter.`,
      )
    ) {
      return;
    }
    setBulkActionLoading(true);
    try {
      const response = await fetch("/api/admin/submissions/delete", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-CSRF-Token": csrfToken,
        },
        body: JSON.stringify({
          ids: Array.from(selectedIds),
          type: tabToCollectionType(activeTab),
        }),
        credentials: "same-origin",
      });
      if (!response.ok) {
        const data = await response.json().catch(() => null);
        throw new Error(data?.error || "Delete failed");
      }
      setSelectedIds(new Set());
      fetchSubmissions();
      setToast({ message: `Archived ${count} submission(s)`, type: "success" });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Delete failed");
    } finally {
      setBulkActionLoading(false);
    }
  };

  const handleArchive = async (submissionId: string) => {
    if (!window.confirm("Archive this submission?")) return;
    try {
      const response = await fetch("/api/admin/submissions/delete", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-CSRF-Token": csrfToken,
        },
        body: JSON.stringify({
          ids: [submissionId],
          type: tabToCollectionType(activeTab),
        }),
        credentials: "same-origin",
      });
      if (!response.ok) {
        const data = await response.json().catch(() => null);
        throw new Error(data?.error || "Archive failed");
      }
      setSelectedSubmission(null);
      fetchSubmissions();
      setToast({ message: "Submission archived", type: "success" });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Archive failed");
    }
  };

  const exportSelectedCSV = () => {
    const selected = submissions.filter((s) => selectedIds.has(s.id));
    if (selected.length === 0) return;
    downloadCSV(selected);
  };

  const exportAllCSV = async () => {
    setBulkActionLoading(true);
    try {
      const params = new URLSearchParams({
        type: tabToCollectionType(activeTab),
        status: statusFilter,
        sortOrder,
      });
      if (searchQuery) params.set("search", searchQuery);
      if (dateFrom) params.set("dateFrom", dateFrom);
      if (dateTo) params.set("dateTo", dateTo);

      const response = await fetch(`/api/admin/submissions/export?${params}`, {
        credentials: "same-origin",
      });
      if (!response.ok) {
        if (response.status === 401) {
          onLogout();
          return;
        }
        throw new Error(`Export failed (${response.status})`);
      }
      const blob = await response.blob();
      if (blob.size === 0) {
        setError("No submissions match current filters");
        return;
      }
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `${activeTab}_all_submissions_${new Date().toISOString().split("T")[0]}.csv`;
      link.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Export failed");
    } finally {
      setBulkActionLoading(false);
    }
  };


  const downloadCSV = (items: Submission[]) => {
    const headers = [
      "Email",
      "Name",
      "Phone",
      "Business",
      "Industry",
      "Project",
      "Message",
      "Status",
      "Date",
      "Source",
    ];
    const rows = items.map((s) => [
      s.email,
      s.name || "",
      s.phone || "",
      s.businessName || "",
      s.industry || "",
      s.project || "",
      s.message || "",
      s.status,
      s.timestamp ? formatDate(s.timestamp) : "",
      s.source || "",
    ]);

    const csvContent = [
      headers.join(","),
      ...rows.map((row) => row.map(escapeCSVField).join(",")),
    ].join("\n");

    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `${activeTab}_submissions_${new Date().toISOString().split("T")[0]}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const toggleSort = () => setSortOrder((o) => (o === "desc" ? "asc" : "desc"));

  const navGroup = NAV.find(({ items }) => items.some((item) => item.tab === activeTab))?.group;
  const publicPage = PUBLIC_PAGES[activeTab];
  const selectedIndex = selectedSubmission
    ? submissions.findIndex((s) => s.id === selectedSubmission.id)
    : -1;
  const prevSubmission = selectedIndex > 0 ? submissions[selectedIndex - 1] : undefined;
  const nextSubmission = selectedIndex >= 0 ? submissions[selectedIndex + 1] : undefined;

  return (
    <div className="flex min-h-screen bg-white text-ops-ink">
      <AdminSidebar
        activeTab={activeTab}
        sidebarOpen={sidebarOpen}
        collapsed={sidebarCollapsed}
        onTabChange={changeTab}
        onCloseSidebar={() => setSidebarOpen(false)}
        onLogout={onLogout}
      />

      <div className="flex min-w-0 flex-1 flex-col">
        <div className="flex h-14 items-center justify-between px-3 md:px-4">
          <button
            type="button"
            onClick={toggleSidebar}
            aria-label="Toggle sidebar"
            title="Toggle sidebar"
            className={ICON_BUTTON}
          >
            <PanelLeft className="h-[18px] w-[18px]" strokeWidth={1.75} />
          </button>
          <button
            type="button"
            onClick={() => setRefreshToken((t) => t + 1)}
            aria-label="Refresh"
            title="Refresh"
            className={ICON_BUTTON}
          >
            {/* Keyed so every click replays one turn; the panels show their own loading. */}
            <RefreshCw
              key={refreshToken}
              className={`h-[18px] w-[18px] ${refreshToken > 0 ? "motion-safe:animate-[spin_0.6s_ease-out]" : ""}`}
              strokeWidth={1.75}
            />
          </button>
        </div>

        <main className="mx-auto w-full max-w-[1360px] flex-1 px-4 pb-16 pt-2 md:px-10 xl:px-14">
          {/* Session Expiry Warning */}
          {sessionWarning && (
            <div className="mb-6 flex items-center justify-between rounded-xl border border-[#F2D58B] bg-[#FFF8E6] px-4 py-3">
              <p className="text-sm text-[#7A4B00]">
                <strong>Session expiring soon.</strong> Save your work and
                re-login to continue.
              </p>
              <button
                onClick={() => setSessionWarning(false)}
                aria-label="Dismiss"
                className="ml-4 shrink-0 rounded p-1 transition-colors hover:bg-[#F2D58B]/40"
              >
                <X className="h-4 w-4 text-[#7A4B00]" />
              </button>
            </div>
          )}

          {/* Header */}
          <div className="mb-6 flex flex-wrap items-start justify-between gap-4 md:mb-8">
            <div className="min-w-0">
              <h1 className="flex flex-wrap items-center gap-x-2 text-2xl font-semibold tracking-tight md:text-[28px]">
                {navGroup && (
                  <>
                    <span className="font-medium text-ops-muted">{navGroup}</span>
                    <ChevronRight aria-hidden className="h-5 w-5 text-ops-muted/70" strokeWidth={2} />
                  </>
                )}
                {TAB_META[activeTab].title}
              </h1>
              <p className="mt-2 text-sm text-ops-muted">
                {TAB_META[activeTab].description}
              </p>
            </div>
            {isSubmissionsTab && (
              <Button
                variant="outline"
                onClick={exportAllCSV}
                disabled={isLoading || bulkActionLoading}
                title="Export all matching submissions as CSV"
                className="h-10 px-4"
              >
                <Download className="h-4 w-4" />
                Export
              </Button>
            )}
            {publicPage && (
              <Button variant="outline" asChild className="h-10 px-4">
                <a href={publicPage.href} target="_blank" rel="noopener noreferrer">
                  {publicPage.label}
                  <ExternalLink className="h-4 w-4" />
                </a>
              </Button>
            )}
          </div>

          {/* Dashboard View */}
          {activeTab === "dashboard" && (
            <DashboardOverview
              onLogout={onLogout}
              onSwitchTab={changeTab}
              refreshToken={refreshToken}
            />
          )}

          {activeTab === "optimizer" && (
            <OptimizerPanel onLogout={onLogout} refreshToken={refreshToken} />
          )}
          {activeTab === "audits" && (
            <StoreAuditPanel
              onLogout={onLogout}
              csrfToken={csrfToken}
              refreshToken={refreshToken}
            />
          )}
          {activeTab === "feedback" && (
            <PluginFeedbackPanel onLogout={onLogout} refreshToken={refreshToken} />
          )}
          {activeTab === "outreach" && (
            <OutreachPanel
              csrfToken={csrfToken}
              onLogout={onLogout}
              onToast={(message) => setToast({ message, type: "success" })}
              onDirtyChange={handleDirtyChange}
              refreshToken={refreshToken}
            />
          )}
          {activeTab === "ai-readiness" && (
            <AiReadinessPanel
              csrfToken={csrfToken}
              onLogout={onLogout}
              onToast={(message) => setToast({ message, type: "success" })}
              onDirtyChange={handleDirtyChange}
              refreshToken={refreshToken}
            />
          )}

          {activeTab === "themes" && (
            <ThemesPanel
              csrfToken={csrfToken}
              onLogout={onLogout}
              onToast={(message) => setToast({ message, type: "success" })}
              onManageCategories={() => changeTab("theme-categories")}
              categoryFilter={themeCategoryFilter}
              onCategoryFilterChange={setThemeCategoryFilter}
              onDirtyChange={handleDirtyChange}
            />
          )}

          {activeTab === "theme-categories" && (
            <CategoriesPanel
              csrfToken={csrfToken}
              onLogout={onLogout}
              onToast={(message) => setToast({ message, type: "success" })}
              onViewThemes={(slug) => {
                setThemeCategoryFilter(slug);
                changeTab("themes");
              }}
            />
          )}

          {activeTab === "theme-cursor" && (
            <PremiumCursorPanel
              csrfToken={csrfToken}
              onLogout={onLogout}
              onToast={(message) => setToast({ message, type: "success" })}
            />
          )}

          {activeTab === "licenses" && (
            <LicensesPanel
              csrfToken={csrfToken}
              onLogout={onLogout}
              onToast={(message) => setToast({ message, type: "success" })}
              refreshToken={refreshToken}
            />
          )}
          {/* Submissions View */}
          {isSubmissionsTab && (
            <>
              <SubmissionsStats
                stats={stats}
                loading={isLoading && submissions.length === 0}
              />

              <SubmissionsFilters
                searchQuery={searchQuery}
                onSearchChange={handleSearchChange}
                statusFilter={statusFilter}
                onStatusFilterChange={(v) => {
                  setStatusFilter(v);
                  resetPage();
                }}
                readFilter={readFilter}
                onReadFilterChange={(v) => {
                  setReadFilter(v);
                  resetPage();
                }}
                unreadCount={stats.unread}
                sortOrder={sortOrder}
                onSortOrderToggle={toggleSort}
                dateFrom={dateFrom}
                dateTo={dateTo}
                onDateFromChange={(v) => {
                  setDateFrom(v);
                  resetPage();
                }}
                onDateToChange={(v) => {
                  setDateTo(v);
                  resetPage();
                }}
                onClearDates={() => {
                  setDateFrom("");
                  setDateTo("");
                  resetPage();
                }}
              />

              {/* Error */}
              {error && (
                <div
                  className="mb-4 flex items-center justify-between rounded-xl border border-[#FECDCA] bg-[#FEF3F2] px-4 py-3 text-sm text-[#B42318]"
                  role="alert"
                >
                  <div>
                    <strong className="font-medium">Error:</strong> {error}
                  </div>
                  <button
                    onClick={() => setError("")}
                    aria-label="Dismiss error"
                    className="ml-4 shrink-0 rounded p-1 transition-colors hover:bg-[#B42318]/10"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              )}

              {/* Loading: first load or after a tab switch. Reloads keep rows and dim them. */}
              {isLoading && submissions.length === 0 && (
                <div
                  className="rounded-xl border border-ops-line bg-white"
                  aria-busy="true"
                  aria-label="Loading submissions"
                >
                  {Array.from({ length: 8 }, (_, i) => (
                    <div
                      key={i}
                      className="flex items-center gap-6 border-b border-ops-line px-4 py-4 last:border-b-0"
                    >
                      <Skeleton className="h-4 w-4 rounded-sm" />
                      <Skeleton className="h-3.5 w-48" />
                      <Skeleton className="hidden h-3.5 w-28 sm:block" />
                      <Skeleton className="h-5 w-14" />
                      <Skeleton className="ml-auto hidden h-3.5 w-32 md:block" />
                    </div>
                  ))}
                </div>
              )}

              <BulkActionToolbar
                selectedCount={selectedIds.size}
                bulkActionLoading={bulkActionLoading}
                onBulkRetry={handleBulkRetry}
                onMarkRead={handleBulkRead}
                onExportSelected={exportSelectedCSV}
                onBulkDelete={handleBulkDelete}
              />

              {/* Table */}
              {submissions.length > 0 && (
                <div
                  className={`overflow-hidden rounded-xl border border-ops-line bg-white transition-opacity ${isLoading ? "opacity-60" : ""}`}
                  aria-busy={isLoading}
                >
                  <Table>
                    <TableHeader>
                      <TableRow className="hover:bg-transparent">
                        <TableHead className="w-10 pl-4 pr-0">
                          <input
                            type="checkbox"
                            checked={
                              submissions.length > 0 &&
                              submissions.every((s) => selectedIds.has(s.id))
                            }
                            onChange={(e) => {
                              if (e.target.checked) {
                                setSelectedIds(
                                  new Set(submissions.map((s) => s.id)),
                                );
                              } else {
                                setSelectedIds(new Set());
                              }
                            }}
                            aria-label="Select all on this page"
                            className="h-4 w-4 cursor-pointer accent-ops-ink"
                          />
                        </TableHead>
                        <TableHead>Email</TableHead>
                        <TableHead className="hidden lg:table-cell">Name</TableHead>
                        <TableHead>Status</TableHead>
                        <TableHead
                          className="hidden sm:table-cell"
                          aria-sort={sortOrder === "desc" ? "descending" : "ascending"}
                        >
                          <button
                            type="button"
                            onClick={toggleSort}
                            className="-mx-1.5 inline-flex items-center gap-1.5 rounded-md px-1.5 py-1 transition-colors hover:bg-ops-ink/[0.05] focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ops-ink/25"
                          >
                            Date
                            {sortOrder === "desc" ? (
                              <ArrowDownWideNarrow aria-hidden className="h-4 w-4 text-ops-muted" />
                            ) : (
                              <ArrowUpNarrowWide aria-hidden className="h-4 w-4 text-ops-muted" />
                            )}
                            <span className="sr-only">
                              , {sortOrder === "desc" ? "newest" : "oldest"} first. Toggle order
                            </span>
                          </button>
                        </TableHead>
                        <TableHead className="w-10 px-1">
                          <span className="sr-only">Read state</span>
                        </TableHead>
                        <TableHead className="w-8 pl-0 pr-4">
                          <span className="sr-only">Open</span>
                        </TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {submissions.map((submission) => (
                        <TableRow
                          key={submission.id}
                          tabIndex={0}
                          onClick={() => openSubmission(submission)}
                          onKeyDown={(e) => {
                            if (e.key === "Enter" && e.target === e.currentTarget) {
                              openSubmission(submission);
                            }
                          }}
                          className="cursor-pointer focus-visible:bg-zinc-50 focus-visible:shadow-[inset_2px_0_0_var(--color-ops-ink)] focus-visible:outline-hidden"
                        >
                          <TableCell
                            className="pl-4 pr-0"
                            onClick={(e) => e.stopPropagation()}
                          >
                            <input
                              type="checkbox"
                              checked={selectedIds.has(submission.id)}
                              onChange={() => {
                                setSelectedIds((prev) => {
                                  const next = new Set(prev);
                                  if (next.has(submission.id)) {
                                    next.delete(submission.id);
                                  } else {
                                    next.add(submission.id);
                                  }
                                  return next;
                                });
                              }}
                              aria-label={`Select ${submission.email}`}
                              className="h-4 w-4 cursor-pointer accent-ops-ink"
                            />
                          </TableCell>
                          <TableCell className="w-full max-w-0">
                            <span className="flex items-center gap-2">
                              <span
                                aria-hidden
                                className={`h-2 w-2 shrink-0 rounded-full ${submission.read ? "bg-transparent" : "bg-[#2563EB]"}`}
                              />
                              {!submission.read && <span className="sr-only">Unread: </span>}
                              <span
                                className={`block truncate ${submission.read ? "font-normal text-ops-muted" : "font-semibold"}`}
                              >
                                {submission.email}
                              </span>
                            </span>
                            {/* Name and date columns fold in here on narrow screens */}
                            <span className="block truncate pl-4 text-xs text-ops-muted lg:hidden">
                              {submission.name}
                              {submission.name && submission.timestamp && (
                                <span className="sm:hidden"> · </span>
                              )}
                              {submission.timestamp && (
                                <span className="sm:hidden">
                                  {formatDate(submission.timestamp)}
                                </span>
                              )}
                            </span>
                          </TableCell>
                          <TableCell className="hidden whitespace-nowrap text-ops-muted lg:table-cell">
                            {submission.name || "—"}
                          </TableCell>
                          <TableCell>
                            <Badge
                              variant={
                                submission.status as
                                  | "sent"
                                  | "failed"
                                  | "pending"
                                  | "queued"
                                  | "queued_for_retry"
                                  | "archived"
                                  | "default"
                              }
                            >
                              {formatStatus(submission.status)}
                            </Badge>
                          </TableCell>
                          <TableCell className="hidden whitespace-nowrap text-sm text-ops-muted sm:table-cell">
                            {submission.timestamp
                              ? formatDate(submission.timestamp)
                              : "—"}
                          </TableCell>
                          <TableCell
                            className="px-1 text-right"
                            onClick={(e) => e.stopPropagation()}
                          >
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                void setRead([submission.id], !submission.read);
                              }}
                              aria-label={`${submission.read ? "Mark as unread" : "Mark as read"}: ${submission.email}`}
                              className="group/tip relative grid h-8 w-8 place-items-center rounded-md text-ops-muted transition-colors hover:bg-ops-ink/[0.05] hover:text-ops-ink focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ops-ink/25"
                            >
                              {submission.read ? (
                                <MailIcon className="h-4 w-4" strokeWidth={1.75} />
                              ) : (
                                <MailOpen className="h-4 w-4" strokeWidth={1.75} />
                              )}
                              <span
                                aria-hidden
                                className="pointer-events-none absolute right-full top-1/2 z-10 mr-1.5 -translate-y-1/2 whitespace-nowrap rounded-md bg-ops-ink px-2 py-1 text-xs font-medium text-white opacity-0 shadow-xs transition-opacity group-hover/tip:opacity-100 group-focus-visible/tip:opacity-100"
                              >
                                {submission.read ? "Mark as unread" : "Mark as read"}
                              </span>
                            </button>
                          </TableCell>
                          <TableCell className="pl-0 pr-4 text-ops-muted/60">
                            <ChevronRight aria-hidden className="ml-auto h-4 w-4" />
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>

                  {/* Pagination */}
                  {totalPages > 1 && (
                    <div className="flex items-center justify-between border-t border-ops-line px-4 py-3">
                      <span className="text-sm text-ops-muted">
                        Page {page} of {totalPages}
                      </span>
                      <div className="flex gap-2">
                        <Button
                          variant="outline"
                          size="icon"
                          className="h-8 w-8"
                          onClick={() => setPage((p) => Math.max(1, p - 1))}
                          disabled={page === 1}
                          aria-label="Previous page"
                        >
                          <ChevronLeft className="h-4 w-4" />
                        </Button>
                        <Button
                          variant="outline"
                          size="icon"
                          className="h-8 w-8"
                          onClick={() =>
                            setPage((p) => Math.min(totalPages, p + 1))
                          }
                          disabled={page === totalPages}
                          aria-label="Next page"
                        >
                          <ChevronRight className="h-4 w-4" />
                        </Button>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* Empty state */}
              {!isLoading && submissions.length === 0 && (
                <div className="rounded-xl border border-ops-line bg-white py-16 text-center">
                  <Mail
                    className="mx-auto mb-3 h-6 w-6 text-ops-muted/60"
                    strokeWidth={1.5}
                  />
                  <p className="text-sm text-ops-muted">
                    {searchQuery || statusFilter !== "all" || readFilter !== "all" || dateFrom || dateTo
                      ? "No submissions match these filters."
                      : "No submissions yet."}
                  </p>
                </div>
              )}
            </>
          )}
        </main>
      </div>

      {/* Toast Notification */}
      {toast && (
        <div
          className="fixed top-4 right-4 z-modal bg-ops-ink text-white px-4 py-3 rounded-lg shadow-[0_12px_32px_-8px_rgba(24,24,27,0.45)] flex items-center gap-3 max-w-sm"
          role="status"
          aria-live="polite"
        >
          <CheckCircle className="w-4 h-4 shrink-0" />
          <span className="text-sm font-medium">{toast.message}</span>
          <button
            onClick={() => setToast(null)}
            aria-label="Dismiss"
            className="p-1 hover:bg-[#27272A] transition-colors shrink-0"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Detail drawer */}
      {selectedSubmission && (
        <DetailModal
          submission={selectedSubmission}
          onClose={() => setSelectedSubmission(null)}
          onPrev={prevSubmission && (() => openSubmission(prevSubmission))}
          onNext={nextSubmission && (() => openSubmission(nextSubmission))}
          onRetry={handleRetry}
          onArchive={handleArchive}
          onToggleRead={(id, read) => setRead([id], read)}
          retrying={retrying}
        />
      )}
    </div>
  );
}
