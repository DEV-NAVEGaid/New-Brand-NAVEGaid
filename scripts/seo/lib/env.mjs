/**
 * Loads repo secrets for the SEO scripts.
 * `.env.local` is gitignored and is the only place the API credentials live;
 * process env wins so CI can inject them instead.
 */

import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import dotenv from "dotenv";

export const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..", "..", "..");

export function loadEnv() {
  dotenv.config({ path: join(ROOT, ".env.local"), quiet: true });
}

/** Fails fast with the remediation rather than a stack trace deep in a fetch. */
export function requireEnv(names) {
  const missing = names.filter((name) => !process.env[name]);
  if (missing.length) {
    console.error(
      [
        `Missing environment variable(s): ${missing.join(", ")}.`,
        "Add them to .env.local or provide them in the environment, then re-run.",
      ].join("\n"),
    );
    process.exit(1);
  }
}
