"use client";

import { useEffect } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";

// The root layout (and with it the i18n provider) is gone when this renders, so the copy lives here.
const COPY = {
  en: {
    title: "Something went wrong",
    description:
      "The site hit an unexpected error. Our team has been notified and is looking into it. Try again, or go back to the homepage.",
    home: "Go to homepage",
    retry: "Try again",
  },
  de: {
    title: "Etwas ist schiefgelaufen",
    description:
      "Auf der Website ist ein unerwarteter Fehler aufgetreten. Unser Team wurde benachrichtigt und kümmert sich darum. Versuchen Sie es erneut oder kehren Sie zur Startseite zurück.",
    home: "Zur Startseite",
    retry: "Erneut versuchen",
  },
} as const;

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const pathname = usePathname();
  const locale = pathname?.startsWith("/de") ? "de" : "en";
  const copy = COPY[locale];

  useEffect(() => {
    // Log error to console in development
    console.error("[Global Error Boundary]:", error);
  }, [error]);

  return (
    <html lang={locale}>
      <body>
        <div className="min-h-screen flex items-center justify-center bg-linear-to-b from-bgDark via-[#0A1515] to-bgDark px-4">
          <div className="text-center max-w-md">
            {/* Error Icon */}
            <div className="mb-8">
              <svg
                className="mx-auto h-16 w-16 text-red-500"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"
                />
              </svg>
            </div>

            {/* Heading */}
            <h1 className="text-3xl sm:text-4xl md:text-5xl font-bold text-white mb-4">
              {copy.title}
            </h1>

            {/* Description */}
            <p className="text-textGray text-base md:text-lg mb-8 leading-relaxed md:leading-7">
              {copy.description}
            </p>
            {/* Action Buttons - Go Home (Primary), Try Again (Secondary) */}
            <div className="flex flex-col sm:flex-row gap-4 justify-center">
              <Link
                href={`/${locale}`}
                className="inline-flex items-center justify-center bg-white text-bgDark px-8 py-3 rounded-xs font-semibold hover:bg-bgDark hover:text-white transition-colors"
              >
                {copy.home}
              </Link>
              <button
                onClick={() => reset()}
                className="inline-flex items-center justify-center border-2 border-gray-600 text-white px-8 py-3 rounded-xs font-semibold hover:bg-gray-700 hover:border-gray-700 transition-colors"
              >
                {copy.retry}
              </button>
            </div>

            {/* Error Details (Development Only) */}
            {process.env.NODE_ENV === "development" && (
              <details className="mt-8 text-left">
                <summary className="text-textGray text-sm cursor-pointer hover:text-white transition-colors">
                  Error Details (Dev Only)
                </summary>
                <pre className="mt-4 p-4 bg-gray-900 text-red-400 text-xs rounded-xs overflow-auto max-h-48">
                  {error.message}
                  {error.stack && `\n\n${error.stack}`}
                </pre>
              </details>
            )}
          </div>
        </div>
      </body>
    </html>
  );
}
