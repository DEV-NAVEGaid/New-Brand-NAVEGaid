import { describe, expect, it } from "vitest";
import { refineReportCopy } from "./reportCopy";

describe("refineReportCopy", () => {
  it("replaces urgency-killing and DIY-handing copy without altering HTML structure", () => {
    const html = [
      '<div class="tile bad"><dt>Things to fix</dt><dd class="v">6</dd><dd class="note">None of them urgent</dd></div>',
      '<div class="cta"><h3>Want AI assistants to name your store?</h3><p>Book a free call, or reply “yes” to the email this link came in, and we\'ll tell you what we\'d change first.</p></div>',
      "<header><h2>All checks</h2><p>The full list, for you or whoever builds your store.</p></header>",
    ].join("");

    const out = refineReportCopy(html);
    expect(out).toContain('<dd class="note">Gaps costing you AI recommendations</dd>');
    expect(out).toContain("<p>What passed and what's holding your store back.</p>");
    expect(out).toContain("<p>Reply “yes” to the email this link came in, or book a free call — we'll walk you through the gaps and fix them for you.</p>");
    expect(out).not.toContain("None of them urgent");
    expect(out).not.toContain("whoever builds your store");
    expect(out).not.toContain("what we'd change first");
  });

  it("leaves reports with urgent counts untouched", () => {
    const html = '<div class="tile bad"><dt>Things to fix</dt><dd class="v">7</dd><dd class="note">1 of them urgent</dd></div>';
    expect(refineReportCopy(html)).toBe(html);
  });
});
