"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import { Check, Copy, Loader2, Search, KeyRound, Lock } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { formatStatus, type License } from "./types";
import { Skeleton } from "./Skeleton";

type LicenseAction = "reset" | "revoke" | "restore";

interface LicensesPanelProps {
  csrfToken: string;
  onLogout: () => void;
  onToast: (message: string) => void;
  /** Bumped by the console's refresh button. */
  refreshToken: number;
}

const THEME_STORAGE_KEY = "admin_license_theme";
// sessionStorage: survives reloads, cleared when the tab closes.
const TOKEN_STORAGE_KEY = "admin_license_token";

const ACTION_COPY: Record<
  LicenseAction,
  { title: string; body: (l: License) => string; confirm: string; done: string }
> = {
  reset: {
    title: "Release from store",
    body: (l) =>
      `${l.license_code} is released from ${l.store_id}. The next store that activates it becomes its owner. Use this when the merchant moves stores.`,
    confirm: "Release code",
    done: "Code released",
  },
  revoke: {
    title: "Revoke code",
    body: (l) => `${l.license_code} stops working until you restore it.`,
    confirm: "Revoke code",
    done: "Code revoked",
  },
  restore: {
    title: "Restore code",
    body: (l) => `${l.license_code} becomes usable again.`,
    confirm: "Restore code",
    done: "Code restored",
  },
};

function readStorage(storage: "local" | "session", key: string): string {
  try {
    return (
      (storage === "local" ? localStorage : sessionStorage).getItem(key) ?? ""
    );
  } catch {
    return "";
  }
}

function writeSessionToken(value: string | null): void {
  try {
    if (value) sessionStorage.setItem(TOKEN_STORAGE_KEY, value);
    else sessionStorage.removeItem(TOKEN_STORAGE_KEY);
  } catch {
    // Storage blocked: the code then lasts until the page reloads.
  }
}

function CopyButton({
  value,
  label = "Copy",
  className,
}: {
  value: string;
  label?: string;
  className?: string;
}) {
  const [state, setState] = useState<"idle" | "copied" | "failed">("idle");

  useEffect(() => {
    if (state === "idle") return;
    const t = setTimeout(() => setState("idle"), 1800);
    return () => clearTimeout(t);
  }, [state]);

  return (
    <button
      type="button"
      onClick={() =>
        navigator.clipboard.writeText(value).then(
          () => setState("copied"),
          () => setState("failed"),
        )
      }
      className={className}
      aria-label={`${label} ${value}`}
    >
      {state === "copied" ? (
        <Check className="h-3.5 w-3.5" />
      ) : (
        <Copy className="h-3.5 w-3.5" />
      )}
      <span aria-live="polite">
        {state === "copied"
          ? "Copied"
          : state === "failed"
            ? "Copy blocked"
            : label}
      </span>
    </button>
  );
}

export default function LicensesPanel({
  csrfToken,
  onLogout,
  onToast,
  refreshToken,
}: LicensesPanelProps) {
  const [licenseToken, setLicenseToken] = useState<string | null>(null);
  const [tokenInput, setTokenInput] = useState("");
  const [connecting, setConnecting] = useState(false);
  const [connectError, setConnectError] = useState("");

  const [themes, setThemes] = useState<{ theme_id: string; codes: number }[]>(
    [],
  );
  const [themeId, setThemeId] = useState("");
  const [orderId, setOrderId] = useState("");
  const [email, setEmail] = useState("");
  const [note, setNote] = useState("");
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState("");
  const [issued, setIssued] = useState<License | null>(null);

  const [query, setQuery] = useState("");
  const [licenses, setLicenses] = useState<License[]>([]);
  // The query the visible list was loaded for (the input may have moved on).
  const [shownQuery, setShownQuery] = useState("");
  const [listLoading, setListLoading] = useState(true);
  const [listError, setListError] = useState("");

  const [pending, setPending] = useState<{
    license: License;
    action: LicenseAction;
  } | null>(null);
  const [actionLoading, setActionLoading] = useState(false);
  const [actionError, setActionError] = useState("");

  const searchIdRef = useRef(0);
  // Read through a ref so the 8-minute CSRF refresh doesn't refetch the list.
  const csrfRef = useRef(csrfToken);
  csrfRef.current = csrfToken;
  const tokenRef = useRef("");
  // Refresh re-runs the search on screen, not whatever is typed in the box.
  const shownQueryRef = useRef("");
  shownQueryRef.current = shownQuery;

  const disconnect = useCallback((message = "") => {
    tokenRef.current = "";
    writeSessionToken(null);
    setLicenseToken(null);
    setConnectError(message);
    setLicenses([]);
    setThemes([]);
    setIssued(null);
  }, []);

  const request = useCallback(
    async <T,>(
      path: string,
      init?: { method: "POST"; body: unknown },
    ): Promise<T> => {
      const res = await fetch(path, {
        method: init?.method ?? "GET",
        headers: {
          "X-License-Token": tokenRef.current,
          ...(init && {
            "Content-Type": "application/json",
            "X-CSRF-Token": csrfRef.current,
          }),
        },
        body: init ? JSON.stringify(init.body) : undefined,
        credentials: "same-origin",
      });
      const data = await res.json().catch(() => null);
      if (res.status === 401) {
        onLogout();
        throw new Error("Session ended. Sign in again.");
      }
      if (data?.licenseAuth) {
        disconnect(data.error);
        throw new Error(data.error);
      }
      if (!res.ok)
        throw new Error(data?.error || `Request failed (${res.status})`);
      return data as T;
    },
    [onLogout, disconnect],
  );

  const loadThemes = useCallback(async () => {
    try {
      const data = await request<{
        themes: { theme_id: string; codes: number }[];
      }>("/api/admin/licenses/themes");
      setThemes(data.themes);
    } catch {
      // Theme suggestions are optional; the field still accepts any ID.
    }
  }, [request]);

  const search = useCallback(
    async (q: string) => {
      const id = ++searchIdRef.current;
      setListLoading(true);
      setListError("");
      try {
        const data = await request<{ licenses: License[] }>(
          `/api/admin/licenses?q=${encodeURIComponent(q.trim())}`,
        );
        if (id === searchIdRef.current) {
          setLicenses(data.licenses);
          setShownQuery(q.trim());
        }
      } catch (err) {
        if (id === searchIdRef.current) {
          setListError(
            err instanceof Error ? err.message : "Couldn't load licenses",
          );
        }
      } finally {
        if (id === searchIdRef.current) setListLoading(false);
      }
    },
    [request],
  );

  useEffect(() => {
    setThemeId(readStorage("local", THEME_STORAGE_KEY));
    const saved = readStorage("session", TOKEN_STORAGE_KEY);
    if (saved) {
      tokenRef.current = saved;
      setLicenseToken(saved);
    }
  }, []);

  useEffect(() => {
    if (!licenseToken) return;
    loadThemes();
    search(shownQueryRef.current);
  }, [licenseToken, loadThemes, search, refreshToken]);

  const handleConnect = async (e: React.FormEvent) => {
    e.preventDefault();
    const token = tokenInput.trim();
    if (!token) return;
    setConnecting(true);
    setConnectError("");
    tokenRef.current = token;
    try {
      // Themes is the cheapest authenticated call; it doubles as the check.
      await request("/api/admin/licenses/themes");
      writeSessionToken(token);
      setTokenInput("");
      setLicenseToken(token);
    } catch (err) {
      tokenRef.current = "";
      setConnectError(err instanceof Error ? err.message : "Couldn't connect");
    } finally {
      setConnecting(false);
    }
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreating(true);
    setCreateError("");
    try {
      const license = await request<License>("/api/admin/licenses", {
        method: "POST",
        body: {
          theme_id: themeId.trim(),
          order_id: orderId.trim(),
          email: email.trim() || undefined,
          note: note.trim() || undefined,
        },
      });
      try {
        localStorage.setItem(THEME_STORAGE_KEY, license.theme_id);
      } catch {
        // Remembering the last theme is a convenience only.
      }
      setIssued(license);
      setOrderId("");
      setEmail("");
      setNote("");
      loadThemes();
      search(query);
    } catch (err) {
      setCreateError(
        err instanceof Error ? err.message : "Couldn't create the code",
      );
    } finally {
      setCreating(false);
    }
  };

  const runAction = async () => {
    if (!pending) return;
    setActionLoading(true);
    setActionError("");
    try {
      await request(
        `/api/admin/licenses/${encodeURIComponent(pending.license.license_code)}/${pending.action}`,
        { method: "POST", body: {} },
      );
      onToast(ACTION_COPY[pending.action].done);
      setPending(null);
      search(query);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : "Action failed");
    } finally {
      setActionLoading(false);
    }
  };

  const fieldLabel = "text-sm font-medium text-ops-ink";

  if (!licenseToken) {
    return (
      <div className="flex min-h-[55vh] items-center justify-center">
        <form
          onSubmit={handleConnect}
          className="w-full max-w-sm rounded-xl border border-ops-line bg-white p-6 shadow-[0_1px_2px_rgba(24,24,27,0.04)]"
        >
          <div className="mb-5 flex h-10 w-10 items-center justify-center rounded-lg bg-ops-paper">
            <KeyRound className="h-5 w-5 text-ops-ink" strokeWidth={1.75} />
          </div>
          <h2 className="text-lg font-semibold tracking-tight">
            Connect to the license server
          </h2>
          <p className="mt-1 text-sm text-ops-muted">
            Enter the license admin code to issue and manage theme activation
            codes.
          </p>

          <div className="mt-5 space-y-1.5">
            <label htmlFor="lic-token" className={fieldLabel}>
              License admin code
            </label>
            <Input
              id="lic-token"
              type="password"
              autoComplete="off"
              value={tokenInput}
              onChange={(e) => setTokenInput(e.target.value)}
              className="font-mono"
              autoFocus
              required
            />
          </div>

          {connectError && (
            <p
              role="alert"
              className="mt-3 rounded-lg bg-[#FEF3F2] px-3 py-2 text-sm text-[#B42318]"
            >
              {connectError}
            </p>
          )}

          <Button
            type="submit"
            className="mt-4 w-full"
            disabled={connecting || !tokenInput.trim()}
          >
            {connecting && <Loader2 className="h-4 w-4 animate-spin" />}
            {connecting ? "Connecting" : "Connect"}
          </Button>

          <p className="mt-5 flex items-start gap-2 border-t border-ops-line pt-4 text-xs text-ops-muted">
            <Lock className="mt-px h-3.5 w-3.5 shrink-0" strokeWidth={1.75} />
            Kept only in this browser tab. Closing the tab disconnects.
          </p>
        </form>
      </div>
    );
  }

  return (
    <div className="grid gap-6 xl:grid-cols-[320px_1fr] xl:items-start">
      {/* Issue */}
      <section aria-labelledby="issue-heading" className="space-y-4">
        <form
          onSubmit={handleCreate}
          className="space-y-4 rounded-xl border border-ops-line bg-white p-5"
        >
          <h2
            id="issue-heading"
            className="text-[15px] font-semibold"
          >
            Issue a code
          </h2>

          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-1">
            <div className="space-y-1.5">
              <label htmlFor="lic-theme" className={fieldLabel}>
                Theme ID
              </label>
              <Input
                id="lic-theme"
                list="lic-theme-list"
                value={themeId}
                onChange={(e) => setThemeId(e.target.value)}
                placeholder="navegaid-beauty"
                className="font-mono"
                autoComplete="off"
                required
              />
              <datalist id="lic-theme-list">
                {themes.map((t) => (
                  <option key={t.theme_id} value={t.theme_id}>
                    {t.codes} codes
                  </option>
                ))}
              </datalist>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="lic-order" className={fieldLabel}>
                Etsy order ID
              </label>
              <Input
                id="lic-order"
                value={orderId}
                onChange={(e) => setOrderId(e.target.value)}
                placeholder="3456789012"
                inputMode="numeric"
                className="font-mono"
                autoComplete="off"
                required
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="lic-email" className={fieldLabel}>
                Buyer email{" "}
                <span className="font-normal text-ops-muted">(optional)</span>
              </label>
              <Input
                id="lic-email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                autoComplete="off"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="lic-note" className={fieldLabel}>
                Note{" "}
                <span className="font-normal text-ops-muted">(optional)</span>
              </label>
              <Input
                id="lic-note"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Sent via Etsy Messages"
                maxLength={500}
              />
            </div>
          </div>

          {createError && (
            <p
              role="alert"
              className="rounded-lg bg-[#FEF3F2] px-3 py-2 text-sm text-[#B42318]"
            >
              {createError}
            </p>
          )}

          <Button
            type="submit"
            className="w-full"
            disabled={creating || !themeId.trim() || !orderId.trim()}
          >
            {creating && <Loader2 className="h-4 w-4 animate-spin" />}
            {creating ? "Creating code" : "Create code"}
          </Button>
        </form>

        {issued && (
          <div
            className="relative overflow-hidden rounded-lg bg-ops-ink text-white motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-top-2 motion-safe:duration-300"
            aria-live="polite"
          >
            <div className="px-5 pt-4 pb-3.5">
              <p className="text-xs text-white/55">Issued for order</p>
              <p className="mt-0.5 font-mono text-sm">
                {issued.order_id} <span className="text-white/40">·</span>{" "}
                {issued.theme_id}
              </p>
            </div>
            <div
              aria-hidden
              className="relative h-0 border-t border-dashed border-white/20"
            >
              <span className="absolute -left-2 -top-2 h-4 w-4 rounded-full bg-white" />
              <span className="absolute -right-2 -top-2 h-4 w-4 rounded-full bg-white" />
            </div>
            <div className="px-5 pt-4 pb-5">
              <p className="select-all break-all font-mono text-xl font-medium tracking-[0.08em] text-white sm:text-2xl">
                {issued.license_code}
              </p>
              <div className="mt-4 flex items-center gap-3">
                <CopyButton
                  value={issued.license_code}
                  label="Copy code"
                  className="inline-flex h-8 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-md bg-white px-3 text-xs font-medium text-ops-ink transition-colors hover:bg-ops-paper focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-white/60"
                />
                <p className="text-xs text-white/50">
                  Send it to the buyer in Etsy Messages.
                </p>
              </div>
            </div>
          </div>
        )}

        <Button
          variant="link"
          size="sm"
          className="h-auto px-0"
          onClick={() => disconnect()}
        >
          Disconnect license server
        </Button>

      </section>

      {/* Find & manage */}
      <section
        aria-labelledby="manage-heading"
        className="min-w-0 overflow-hidden rounded-xl border border-ops-line bg-white"
      >
        <div className="flex flex-col gap-3 border-b border-ops-line p-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2
              id="manage-heading"
              className="text-[15px] font-semibold"
            >
              Codes
            </h2>
            {!listLoading && !listError && licenses.length > 0 && (
              <p className="mt-0.5 text-xs text-ops-muted" aria-live="polite">
                {shownQuery
                  ? `${licenses.length} ${licenses.length === 1 ? "match" : "matches"} for “${shownQuery}”`
                  : `Latest ${licenses.length}. Search to find older codes.`}
              </p>
            )}
          </div>
          <form
            role="search"
            onSubmit={(e) => {
              e.preventDefault();
              search(query);
            }}
            className="relative w-full sm:max-w-xs"
          >
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ops-muted" />
            <Input
              type="search"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                // Clearing the box (or its × button) goes back to the latest codes.
                if (!e.target.value && shownQuery) search("");
              }}
              placeholder="Code, order, store or email"
              aria-label="Search licenses"
              className="pl-9"
            />
          </form>
        </div>

        {listError && (
          <p
            role="alert"
            className="m-4 rounded-lg bg-[#FEF3F2] px-3 py-2 text-sm text-[#B42318]"
          >
            {listError}
          </p>
        )}

        {listLoading && licenses.length === 0 ? (
          <ul aria-busy="true" aria-label="Loading codes">
            {Array.from({ length: 6 }, (_, i) => (
              <li
                key={i}
                className="flex items-center gap-6 border-b border-ops-line px-4 py-3.5 last:border-b-0"
              >
                <Skeleton className="h-3.5 w-36" />
                <Skeleton className="h-3.5 w-20" />
                <Skeleton className="hidden h-3.5 w-40 sm:block" />
                <Skeleton className="ml-auto h-5 w-16" />
              </li>
            ))}
          </ul>
        ) : !listError && licenses.length === 0 ? (
          <div className="px-6 py-16 text-center">
            <KeyRound
              className="mx-auto h-6 w-6 text-ops-muted/60"
              strokeWidth={1.5}
            />
            <p className="mt-3 text-sm text-ops-muted">
              {shownQuery
                ? `No codes match “${shownQuery}”.`
                : "No codes yet. Issue one to get started."}
            </p>
          </div>
        ) : (
          <div
            className={
              listLoading
                ? "opacity-60 transition-opacity"
                : "transition-opacity"
            }
          >
            <Table>
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  <TableHead>Code</TableHead>
                  <TableHead className="hidden sm:table-cell">Order</TableHead>
                  <TableHead className="hidden md:table-cell">Store</TableHead>
                  <TableHead className="hidden sm:table-cell">Status</TableHead>
                  <TableHead className="text-right">
                    <span className="sr-only">Actions</span>
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {licenses.map((l) => {
                  const active = l.status === "active";
                  return (
                    <TableRow key={l.license_code}>
                      <TableCell className="whitespace-nowrap font-mono text-[13px]">
                        <span className="flex items-center gap-2">
                          {l.license_code}
                          <CopyButton
                            value={l.license_code}
                            className="inline-flex items-center gap-1 rounded px-1 text-ops-muted transition-colors hover:text-ops-ink focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ops-ink/25 [&>span]:sr-only"
                          />
                        </span>
                        <span className="block text-xs text-ops-muted">
                          {l.theme_id}
                          {/* Order and store columns fold in here on narrow screens */}
                          <span className="sm:hidden"> · #{l.order_id}</span>
                        </span>
                        <span className="block text-xs text-ops-muted md:hidden">
                          {l.store_id ?? "Not activated"}
                        </span>
                        <Badge
                          variant={active ? "active" : "revoked"}
                          className="mt-1.5 font-sans sm:hidden"
                        >
                          {formatStatus(l.status)}
                        </Badge>
                      </TableCell>
                      <TableCell className="hidden whitespace-nowrap sm:table-cell">
                        <span className="font-mono text-[13px]">
                          {l.order_id}
                        </span>
                        {l.email && (
                          <span className="block text-xs text-ops-muted">
                            {l.email}
                          </span>
                        )}
                      </TableCell>
                      <TableCell className="hidden whitespace-nowrap text-[13px] md:table-cell">
                        {l.store_id ?? (
                          <span className="text-ops-muted/70">
                            Not activated
                          </span>
                        )}
                      </TableCell>
                      <TableCell className="hidden sm:table-cell">
                        <Badge variant={active ? "active" : "revoked"}>
                          {formatStatus(l.status)}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-right">
                        <span className="inline-flex flex-wrap justify-end gap-1.5">
                          {l.store_id && (
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() =>
                                setPending({ license: l, action: "reset" })
                              }
                            >
                              Release
                            </Button>
                          )}
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() =>
                              setPending({
                                license: l,
                                action: active ? "revoke" : "restore",
                              })
                            }
                            className={
                              active
                                ? "hover:border-[#B42318]/40 hover:text-[#B42318]"
                                : undefined
                            }
                          >
                            {active ? "Revoke" : "Restore"}
                          </Button>
                        </span>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </div>
        )}
      </section>

      <Dialog
        open={pending !== null}
        onOpenChange={(open) => {
          if (!open && !actionLoading) {
            setPending(null);
            setActionError("");
          }
        }}
      >
        {pending && (
          <DialogContent className="max-w-md">
            <DialogHeader>
              <DialogTitle className="text-lg font-semibold">
                {ACTION_COPY[pending.action].title}
              </DialogTitle>
              <DialogDescription className="text-sm text-ops-muted">
                {ACTION_COPY[pending.action].body(pending.license)}
              </DialogDescription>
            </DialogHeader>
            {actionError && (
              <p
                role="alert"
                className="rounded-lg bg-[#FEF3F2] px-3 py-2 text-sm text-[#B42318]"
              >
                {actionError}
              </p>
            )}
            <div className="flex justify-end gap-2">
              <Button
                variant="outline"
                onClick={() => setPending(null)}
                disabled={actionLoading}
              >
                Cancel
              </Button>
              <Button
                variant={
                  pending.action === "revoke" ? "destructive" : "default"
                }
                onClick={runAction}
                disabled={actionLoading}
              >
                {actionLoading && <Loader2 className="h-4 w-4 animate-spin" />}
                {ACTION_COPY[pending.action].confirm}
              </Button>
            </div>
          </DialogContent>
        )}
      </Dialog>
    </div>
  );
}
