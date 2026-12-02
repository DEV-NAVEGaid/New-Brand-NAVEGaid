import type { CheckDefinition, Finding } from "../types";
import { notApplicable, unknown } from "../registry";
import { stableKey } from "../stable-key";

export const DEFAULT_PLACEHOLDER_STRINGS = ["Lorem ipsum", "lorem ipsum", "Your text here", "your text here", "Dummy product", "dummy product", "Test product", "test product"] as const;

/** An exact configured source-string match is a fact, not a copy-quality judgment. */
function sourceStrings(id: string, rule: "placeholderStrings" | "disallowedWords"): CheckDefinition {
  return {
    id, category: "trust-conversion", class: "verified", severity: "minor", weight: 0,
    tags: ["shopify", "internal"], requiredEvidence: ["theme"], countUnit: "theme text file", ruleVersion: 1, fixTemplateId: id,
    applicability: () => true,
    evaluate: (context) => {
      const configured = rule === "placeholderStrings"
        ? [...DEFAULT_PLACEHOLDER_STRINGS, ...(context.contentRules?.placeholderStrings ?? [])]
        : context.contentRules?.disallowedWords;
      if (!configured) return unknown("theme text file", "No exact-match source strings were configured for this check");
      const allowed = new Set(context.contentRules?.allowedWords ?? []);
      const strings = [...new Set(configured.filter((value) => value.trim().length > 0 && !allowed.has(value)))];
      if (!strings.length) return notApplicable("theme text file");
      const files = context.themeFiles ?? [];
      if (!files.length) return unknown("theme text file", "No supported theme text files were collected");
      const findings: Finding[] = [];
      const failedFiles = new Set<string>();
      for (const file of files) {
        for (const token of strings) {
          const position = file.content.indexOf(token);
          if (position < 0) continue;
          failedFiles.add(file.key);
          const line = file.content.slice(0, position).split("\n").length;
          findings.push({
            key: stableKey({ checkId: id, page: file.key, unit: token }), checkId: id,
            class: "verified", category: "trust-conversion", severity: "minor",
            title: "Configured review string occurs in theme source",
            detail: `The exact configured string ${JSON.stringify(token)} occurs in this source file. Source presence does not establish that shoppers see it.`,
            fixTemplateId: id,
            evidence: [{ source: "theme", url: file.key, unit: token, snippet: file.content.slice(Math.max(0, position - 60), position + token.length + 60), sourceLocation: { url: file.key, line }, observedAt: file.observedAt }],
          });
        }
      }
      const unresolved = context.themeFilesComplete === true ? 0 : 1;
      return {
        status: findings.length ? "fail" : unresolved ? "unknown" : "pass",
        counts: { unit: "theme text file", inspected: files.length + unresolved, failed: failedFiles.size, skipped: 0, unresolved },
        findings, unknownReason: unresolved ? "Theme source collection was incomplete; absent matches cannot be established for omitted files" : undefined,
      };
    },
  };
}

export const themePlaceholderText = sourceStrings("theme.placeholder.text", "placeholderStrings");
export const themeDisallowedWord = sourceStrings("theme.disallowed.word", "disallowedWords");
