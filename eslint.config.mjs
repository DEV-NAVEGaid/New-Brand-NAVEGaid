import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

/**
 * The audit core must stay free of framework and infrastructure imports so the
 * CLI, the web runner and a future Shopify app can execute identical logic.
 * `src/lib/audit/targets.ts` is pure and therefore also boundary-checked.
 */
const AUDIT_CORE_BOUNDARY = {
  files: ["src/lib/audit/**/*.ts"],
  rules: {
    "no-restricted-imports": [
      "error",
      {
        paths: [
          {
            name: "react",
            message: "audit core must stay framework-free",
          },
          {
            name: "next",
            message: "audit core must stay framework-free",
          },
          {
            name: "next/server",
            message: "audit core must stay framework-free",
          },
        ],
        patterns: [
          {
            group: ["next/*", "react*", "firebase-admin*", "@vercel/*", "@getbrevo/*"],
            message:
              "audit core must not depend on Next, React, Firebase, Blob or Brevo; inject capabilities instead",
          },
          {
            group: ["@/lib/firebase/*", "@/lib/queue/*", "@/lib/brevo/*", "@/lib/product-optimizer/*"],
            message: "audit core must not depend on app infrastructure; inject capabilities instead",
          },
        ],
      },
    ],
  },
};

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  {
    // ponytail: React Compiler rules that arrived with eslint-config-next 16.
    // The site doesn't run the compiler and the flagged effects/refs work, so
    // these stay off; turn them on file by file if the compiler is adopted.
    rules: {
      "react-hooks/set-state-in-effect": "off",
      "react-hooks/refs": "off",
      "react-hooks/immutability": "off",
      "react-hooks/incompatible-library": "off",
    },
  },
  AUDIT_CORE_BOUNDARY,
  globalIgnores([".next/**", "out/**", "build/**", "next-env.d.ts"]),
]);

export default eslintConfig;