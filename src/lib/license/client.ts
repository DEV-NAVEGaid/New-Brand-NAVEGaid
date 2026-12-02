import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";

/**
 * Server-only client for the license backend (license-backend repo).
 * The admin UI sends the license admin code (typed in by the admin) in the
 * X-License-Token header to /api/admin/licenses/*, which proxies here after
 * session checks. The backend URL is fixed server-side so the proxy can't be
 * pointed at arbitrary hosts.
 */

export const licenseSchema = z.object({
  license_code: z.string(),
  order_id: z.string(),
  theme_id: z.string(),
  status: z.string(),
  email: z.string().nullish(),
  note: z.string().nullish(),
  store_id: z.string().nullish(),
});

export type License = z.infer<typeof licenseSchema>;

export const licenseListSchema = z.object({ licenses: z.array(licenseSchema) });

export const themeListSchema = z.object({
  themes: z.array(z.object({ theme_id: z.string(), codes: z.coerce.number() })),
});

export const createLicenseSchema = z.object({
  theme_id: z
    .string()
    .trim()
    .min(1, "Theme ID is required")
    .max(80)
    .regex(
      /^[a-z0-9][a-z0-9-]*$/,
      "Theme ID: lowercase letters, digits, dashes",
    ),
  order_id: z.string().trim().min(1, "Order ID is required").max(80),
  email: z.email("Invalid email").max(200).optional(),
  note: z.string().trim().max(500).optional(),
});

export const LICENSE_ACTIONS = ["reset", "revoke", "restore"] as const;
export type LicenseAction = (typeof LICENSE_ACTIONS)[number];

export class LicenseApiError extends Error {
  constructor(
    message: string,
    public status: number,
    // True when the typed license admin code is missing or rejected.
    public licenseAuth = false,
  ) {
    super(message);
  }
}

export function getLicenseToken(request: NextRequest): string {
  const token = request.headers.get("x-license-token")?.trim() ?? "";
  if (!token || token.length > 500) {
    throw new LicenseApiError("Enter the license admin code", 403, true);
  }
  return token;
}

export function licenseErrorResponse(error: unknown): NextResponse {
  if (error instanceof LicenseApiError) {
    return NextResponse.json(
      { error: error.message, licenseAuth: error.licenseAuth || undefined },
      { status: error.status },
    );
  }
  console.error("License proxy error:", error);
  return NextResponse.json(
    { error: "An unexpected error occurred." },
    { status: 500 },
  );
}

export async function licenseFetch<T>(
  token: string,
  path: string,
  schema: z.ZodType<T>,
  init: { method?: "GET" | "POST"; body?: unknown } = {},
): Promise<T> {
  const base = (
    process.env.LICENSE_API_URL || "https://license.navegaid.com"
  ).replace(/\/$/, "");

  let res: Response;
  try {
    res = await fetch(base + path, {
      method: init.method ?? "GET",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: init.body === undefined ? undefined : JSON.stringify(init.body),
      cache: "no-store",
      signal: AbortSignal.timeout(10_000),
    });
  } catch {
    throw new LicenseApiError("License server unreachable", 502);
  }

  const data: unknown = await res.json().catch(() => null);
  if (!res.ok) {
    const message =
      data &&
      typeof data === "object" &&
      "message" in data &&
      typeof data.message === "string"
        ? data.message
        : `License server error (${res.status})`;
    // Upstream 401/403 = wrong license admin code. Never pass 401 through: the
    // UI treats that as "admin session ended" and would sign the admin out.
    if (res.status === 401 || res.status === 403) {
      throw new LicenseApiError("License admin code rejected", 403, true);
    }
    throw new LicenseApiError(message, res.status);
  }

  const parsed = schema.safeParse(data);
  if (!parsed.success)
    throw new LicenseApiError("Unexpected response from license server", 502);
  return parsed.data;
}
