"use client";

import { useState, useEffect, Suspense } from "react";
import AdminLogin from "./_components/AdminLogin";
import SubmissionsTable from "./_components/SubmissionsTable";
import { Skeleton } from "./_components/Skeleton";

/** Mirrors the console layout (sidebar + header) so the first paint doesn't jump. */
function ConsoleSkeleton() {
  return (
    <div
      className="flex min-h-screen bg-white"
      aria-busy="true"
      aria-label="Loading admin console"
    >
      <div className="hidden h-screen w-[272px] shrink-0 py-2 pl-2 lg:block">
        <div className="h-full space-y-6 rounded-xl border border-ops-line bg-zinc-50 px-5 pt-5">
          <Skeleton className="h-6 w-36" />
          <div className="space-y-3 pt-2">
            {Array.from({ length: 6 }, (_, i) => (
              <Skeleton key={i} className="h-4 w-32" />
            ))}
          </div>
        </div>
      </div>
      <div className="mx-auto w-full max-w-[1360px] flex-1 space-y-6 px-4 pt-16 md:px-10 xl:px-14">
        <div className="space-y-3">
          <Skeleton className="h-8 w-56" />
          <Skeleton className="h-4 w-72" />
        </div>
        <div className="grid grid-cols-2 gap-3 md:gap-4 lg:grid-cols-4">
          {Array.from({ length: 4 }, (_, i) => (
            <Skeleton key={i} className="h-[118px] rounded-xl" />
          ))}
        </div>
        <Skeleton className="h-72 w-full rounded-xl" />
      </div>
    </div>
  );
}

export default function AdminPage() {
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [isLoading, setIsLoading] = useState(true);

  // Check session on mount
  useEffect(() => {
    checkSession();
  }, []);

  const checkSession = async () => {
    try {
      const response = await fetch("/api/admin/session");
      setIsAuthenticated(response.ok);
    } catch {
      setIsAuthenticated(false);
    } finally {
      setIsLoading(false);
    }
  };

  const handleLogin = () => {
    setIsAuthenticated(true);
  };

  const handleLogout = async () => {
    try {
      await fetch("/api/admin/logout", { method: "POST" });
    } catch {
      // Ignore logout errors
    }
    setIsAuthenticated(false);
  };

  // Show loading state
  if (isLoading) {
    return <ConsoleSkeleton />;
  }

  // Show login if not authenticated
  if (!isAuthenticated) {
    return <AdminLogin onLogin={handleLogin} />;
  }

  // Show dashboard
  return (
    <Suspense fallback={<ConsoleSkeleton />}>
      <SubmissionsTable onLogout={handleLogout} />
    </Suspense>
  );
}
