"use client";

import { useState, useEffect } from "react";
import { ArrowLeft, Loader2 } from "lucide-react";
import { useRouter } from "@/i18n/routing";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";

interface AdminLoginProps {
  onLogin: () => void;
}

interface LoginMethods {
  password: boolean;
  totp: boolean;
  domain: string;
}

// Fetched right before each sign-in POST, never on mount: the cookie lives 10
// minutes, another admin tab replaces it, and a click that beats the mount fetch
// would carry an empty token through the whole Google popup.
async function getCsrfToken(): Promise<string> {
  const res = await fetch("/api/admin/csrf");
  const data = (await res.json().catch(() => null)) as { token?: unknown } | null;
  if (!res.ok || typeof data?.token !== "string") {
    throw new Error("CSRF token unavailable");
  }
  return data.token;
}

function GoogleMark() {
  return (
    <svg viewBox="0 0 24 24" className="h-4 w-4" aria-hidden>
      <path
        fill="#4285F4"
        d="M23.5 12.3c0-.8-.1-1.6-.2-2.3H12v4.5h6.5a5.6 5.6 0 0 1-2.4 3.6v3h3.9c2.3-2.1 3.5-5.2 3.5-8.8Z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.2 0 6-1.1 8-2.9l-3.9-3c-1.1.7-2.5 1.2-4.1 1.2-3.1 0-5.8-2.1-6.7-5H1.3v3.1A12 12 0 0 0 12 24Z"
      />
      <path
        fill="#FBBC05"
        d="M5.3 14.3a7.2 7.2 0 0 1 0-4.6V6.6H1.3a12 12 0 0 0 0 10.8l4-3.1Z"
      />
      <path
        fill="#EA4335"
        d="M12 4.8c1.8 0 3.3.6 4.6 1.8l3.4-3.4A11.5 11.5 0 0 0 12 0 12 12 0 0 0 1.3 6.6l4 3.1c.9-2.9 3.6-4.9 6.7-4.9Z"
      />
    </svg>
  );
}

export default function AdminLogin({ onLogin }: AdminLoginProps) {
  const router = useRouter();
  const [methods, setMethods] = useState<LoginMethods>({
    password: false,
    totp: false,
    domain: "navegaid.com",
  });
  const [showPassword, setShowPassword] = useState(false);
  const [password, setPassword] = useState("");
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState<"google" | "password" | null>(null);

  useEffect(() => {
    fetch("/api/admin/login")
      .then((res) => (res.ok ? res.json() : null))
      .then((data: LoginMethods | null) => {
        if (data) setMethods(data);
      })
      .catch(() => {
        // Keep defaults: Google sign-in only.
      });
  }, []);

  const submit = async (body: Record<string, string | undefined>) => {
    const response = await fetch("/api/admin/login", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-CSRF-Token": await getCsrfToken(),
      },
      body: JSON.stringify(body),
    });

    if (response.ok) {
      onLogin();
      return;
    }
    const data = await response.json().catch(() => null);
    setError(data?.error || "Sign-in failed. Try again.");
  };

  const handleGoogle = async () => {
    setError("");
    setLoading("google");
    try {
      const [
        { getAuth, GoogleAuthProvider, signInWithPopup, signOut },
        { default: app },
      ] = await Promise.all([
        import("firebase/auth"),
        import("@/lib/firebase/config"),
      ]);
      const auth = getAuth(app);
      const provider = new GoogleAuthProvider();
      // `hd` only pre-filters the account picker; the server enforces the domain.
      provider.setCustomParameters({
        hd: methods.domain,
        prompt: "select_account",
      });
      const result = await signInWithPopup(auth, provider);
      const idToken = await result.user.getIdToken();
      // Our own httpOnly cookie is the session; drop Firebase's browser session.
      await signOut(auth);
      await submit({ idToken });
    } catch (err) {
      const code = (err as { code?: string }).code;
      if (
        code === "auth/popup-closed-by-user" ||
        code === "auth/cancelled-popup-request"
      ) {
        return;
      }
      setError(
        code === "auth/popup-blocked"
          ? "Your browser blocked the sign-in window. Allow pop-ups for this site."
          : "Google sign-in failed. Try again.",
      );
    } finally {
      setLoading(null);
    }
  };

  const handlePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading("password");
    try {
      await submit({ password, code: methods.totp ? code : undefined });
      setCode("");
    } catch {
      setError("Can't reach the server. Check your connection.");
    } finally {
      setLoading(null);
    }
  };

  return (
    <div className="min-h-screen bg-ops-paper text-ops-ink flex items-center justify-center px-4">
      <div className="w-full max-w-[360px]">
        <p className="font-outfit text-2xl font-light tracking-tight">
          NAVEGaid
        </p>
        <p className="mt-1 mb-8 text-sm text-ops-muted">
          Sign in to the admin console.
        </p>

        <div className="space-y-4 rounded-xl border border-ops-line bg-white p-6 shadow-[0_1px_2px_rgba(24,24,27,0.04)]">
          <Button
            type="button"
            variant="outline"
            className="w-full"
            onClick={handleGoogle}
            disabled={loading !== null}
          >
            {loading === "google" ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <GoogleMark />
            )}
            Sign in with Google
          </Button>
          <p className="text-center text-xs text-ops-muted">
            Use your @{methods.domain} account.
          </p>

          {error && (
            <p
              role="alert"
              className="rounded-md bg-[#B42318]/[0.07] px-3 py-2 text-sm text-[#B42318]"
            >
              {error}
            </p>
          )}

          {methods.password && showPassword && (
            <form
              onSubmit={handlePassword}
              className="space-y-4 border-t border-ops-line pt-4"
            >
              <div className="space-y-1.5">
                <label htmlFor="admin-password" className="text-sm font-medium">
                  Password
                </label>
                <Input
                  id="admin-password"
                  type="password"
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  autoFocus
                  required
                />
              </div>

              {methods.totp && (
                <div className="space-y-1.5">
                  <label htmlFor="admin-code" className="text-sm font-medium">
                    Authenticator code
                  </label>
                  <Input
                    id="admin-code"
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    pattern="\d{6}"
                    maxLength={6}
                    value={code}
                    onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))}
                    className="font-mono tracking-[0.4em]"
                    placeholder="000000"
                    required
                  />
                </div>
              )}

              <Button
                type="submit"
                disabled={
                  loading !== null ||
                  !password ||
                  (methods.totp && code.length !== 6)
                }
                className="w-full"
              >
                {loading === "password" && (
                  <Loader2 className="h-4 w-4 animate-spin" />
                )}
                {loading === "password"
                  ? "Signing in"
                  : "Sign in with password"}
              </Button>
            </form>
          )}
        </div>

        <div className="mt-6 flex items-center justify-between text-sm">
          <button
            type="button"
            onClick={() => router.push("/")}
            className="flex items-center gap-1.5 text-ops-muted transition-colors hover:text-ops-ink"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to navegaid.com
          </button>
          {methods.password && !showPassword && (
            <button
              type="button"
              onClick={() => setShowPassword(true)}
              className="text-ops-muted underline-offset-4 transition-colors hover:text-ops-ink hover:underline"
            >
              Use password instead
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
