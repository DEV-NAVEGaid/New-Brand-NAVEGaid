import { readdirSync, readFileSync } from "node:fs";
import { join, relative, sep } from "node:path";
import { describe, expect, it } from "vitest";
import en from "../../messages/en.json";
import { ROUTE_ONLY_NAMESPACES, routeClientMessages, SERVER_ONLY_NAMESPACES, sharedClientMessages } from "./client-messages";

const SRC = join(process.cwd(), "src");
const sourceFiles = (dir: string): string[] =>
  readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return sourceFiles(path);
    return /\.tsx?$/.test(entry.name) && !/\.test\.tsx?$/.test(entry.name) ? [path] : [];
  });

describe("route-only message namespaces", () => {
  it("are left out of the shared browser messages, and nothing else is", () => {
    const shared = sharedClientMessages(en);
    const leftOut = [...Object.keys(ROUTE_ONLY_NAMESPACES), ...SERVER_ONLY_NAMESPACES];
    for (const namespace of leftOut) {
      expect(en).toHaveProperty(namespace);
      expect(shared).not.toHaveProperty(namespace);
    }
    expect(Object.keys(shared).length).toBe(Object.keys(en).length - leftOut.length);
  });

  it("come back in their own route only", () => {
    const about = routeClientMessages(en, "about");
    expect(about).toHaveProperty("AboutPage");
    expect(about).toHaveProperty("Navigation");
    expect(about).not.toHaveProperty("BlogPage");
    expect(about).not.toHaveProperty("Metadata");
  });

  // useTranslations also runs in components a client component pulls in, so server-only means getTranslations only.
  it("never reads a server-only namespace with useTranslations", () => {
    const hook = new RegExp(`useTranslations\\(\\s*["'\`](${SERVER_ONLY_NAMESPACES.join("|")})["'\`.]`);
    const offenders = sourceFiles(SRC).filter((file) => hook.test(readFileSync(file, "utf8")));
    expect(offenders).toEqual([]);
  });

  // A component outside the route would render raw keys, because the shared provider has no such namespace.
  it("are only read by files inside their own route, which has a RouteMessages layout", () => {
    const offenders: string[] = [];
    for (const file of sourceFiles(SRC)) {
      const text = readFileSync(file, "utf8");
      const path = relative(SRC, file).split(sep).join("/");
      for (const [namespace, routes] of Object.entries(ROUTE_ONLY_NAMESPACES)) {
        const reads = new RegExp(`useTranslations\\(\\s*["'\`]${namespace}["'\`.]`).test(text);
        if (reads && !routes.some((route) => path.startsWith(`app/[locale]/${route}/`))) offenders.push(`${path} reads ${namespace}`);
      }
    }
    expect(offenders).toEqual([]);

    // Importing a route's component elsewhere drags its namespace along. Only RelatedGuides
    // does, and it passes the blog cards their own messages.
    const routes = [...new Set(Object.values(ROUTE_ONLY_NAMESPACES).flat())].join("|");
    const importsRoute = new RegExp(`from "@/app/\\[locale\\]/(${routes})/`);
    const outsiders = sourceFiles(SRC)
      .map((file) => relative(SRC, file).split(sep).join("/"))
      .filter((path) => !new RegExp(`^app/\\[locale\\]/(${routes})/`).test(path))
      .filter((path) => importsRoute.test(readFileSync(join(SRC, path), "utf8")));
    expect(outsiders).toEqual(["components/shared/RelatedGuides.tsx"]);

    for (const route of new Set(Object.values(ROUTE_ONLY_NAMESPACES).flat())) {
      const layout = readFileSync(join(SRC, "app", "[locale]", route, "layout.tsx"), "utf8");
      expect(layout).toContain(`routeMessages("${route}")`);
    }
  });
});
