import { describe, expect, it } from "vitest";
import { AI_FOLLOW_UPS, aiReadinessEmail, aiReadinessStepHtml, aiScore, aiScoreField } from "./monitorlyTemplate";

const input = {
  storeName: "Rosen & Söhne <Shop>",
  personalLine: "Your shipping page answers the <big> question.",
  reportUrl: "https://www.navegaid.com/ai-report/abc?x=1&y=2",
  score: 67,
  language: "en" as const,
  siteUrl: "https://www.navegaid.com/",
};

describe("the AI readiness email", () => {
  it("turns checks passed into a score out of 100", () => {
    expect(aiScore("8/12")).toBe(67);
    expect(aiScore("12/12")).toBe(100);
    expect(aiScore(" 0 / 9 ")).toBe(0);
    expect(aiScore("8/0")).toBeNull();
    expect(aiScore(null)).toBeNull();
    expect(aiScore("lots")).toBeNull();
    expect(aiScoreField(67)).toBe("67");
    expect(aiScoreField(null)).toBe("na");
  });

  it("escapes the store's values, shows its own grade and links the button to the report", () => {
    const { html, text } = aiReadinessEmail(input);
    expect(html).not.toContain("<Shop>");
    expect(html).not.toContain("<big>");
    expect(html).toContain("Hi Rosen &#38; Söhne &#60;Shop&#62; team,");
    expect(html).toContain('src="https://www.navegaid.com/email-assets/ai-readiness/score-67.png"');
    expect(html).toContain('alt="AI grade, score 67 out of 100"');
    expect(html).toContain('href="https://www.navegaid.com/ai-report/abc?x=1&#38;y=2"');
    expect(html).toContain("Your shipping page answers the &#60;big&#62; question.");
    expect(html).not.toContain("unsubscribe");
    // NAVEGaid's email now, not Monitorly's (4 Dec demo); the booking link sits under the yes/no ask.
    expect(html).not.toMatch(/monitorly/i);
    expect(text).not.toMatch(/monitorly/i);
    expect(html).toContain('alt="NAVEGaid"');
    expect(html).toContain('href="https://calendar.app.google/');
    expect(text).toContain(input.reportUrl);
    expect(text).toContain("1090 Nicosia, Cyprus");
    expect(aiReadinessEmail({ ...input, unsubscribeUrl: "https://x.test/u" }).html).toContain('href="https://x.test/u"');
  });

  it("leads with the personal line (also in the inbox preview) and ends on one yes/no ask", () => {
    const { html, text } = aiReadinessEmail(input);
    expect(html).toMatch(/opacity:0;">Your shipping page answers the &#60;big&#62; question\. What AI tells shoppers/);
    expect(html.indexOf("Your shipping page answers")).toBeLessThan(html.indexOf("We checked"));
    expect(html).toContain("Want us to fix it? Just reply &ldquo;yes&rdquo;.");
    expect(text).toMatch(/^Hi Rosen & Söhne <Shop> team,\n\nYour shipping page answers the <big> question\.\n\nWe checked how AI assistants like ChatGPT see Rosen/);
    expect(text).toContain("read-only access.\n\nWant us to fix it? Just reply “yes”.\nRather talk first? Book a free call: https://calendar.app.google/");
    expect(text).toContain("See what AI found:\nhttps://www.navegaid.com/ai-report/abc?x=1&y=2\nFree, no sign-up.");
    expect(html).not.toContain("how to fix it");
    expect(html).not.toContain("small fixes");
    // Without a personal line, the greeting and the intro stay one sentence.
    expect(aiReadinessEmail({ ...input, personalLine: null }).text).toMatch(/^Hi Rosen & Söhne <Shop> team, we checked/);
  });

  it("writes German, and shows the no-score badge without a score", () => {
    const { html, text } = aiReadinessEmail({ ...input, language: "de", score: null, personalLine: null });
    expect(html).toContain('<html lang="de"');
    expect(html).toContain("Hallo Rosen &#38; Söhne &#60;Shop&#62;-Team,");
    expect(html).toContain("Sehen, was KI gefunden hat");
    expect(html).toContain("score-na.png");
    expect(text).toContain("die öffentlichen Seiten von Rosen & Söhne <Shop> nur lesend geprüft");
    expect(text).not.toMatch(/&[a-z]+;/i); // no HTML entities left in the plain text
  });

  it("makes the two offers and asks for search data in plain words, in HTML and plain text, English and German", () => {
    const en = aiReadinessEmail(input);
    expect(en.html).toContain("We handle every fix in this audit for you, or go further and improve the pages that bring in your buyers");
    expect(en.html).toContain("your own Google search data with read-only access");
    expect(en.text).toContain("We handle every fix in this audit for you, or go further");
    expect(en.text).not.toMatch(/€|\$\d/); // no price in the email
    const de = aiReadinessEmail({ ...input, language: "de" });
    expect(de.html).toContain("mit Ihren eigenen Google-Suchdaten und nur lesendem Zugriff");
    expect(de.text).toContain("Wir setzen jede Korrektur aus diesem Audit für Sie um oder gehen weiter");
    expect(de.text).not.toMatch(/€/);
    expect(de.text).not.toMatch(/&[a-z]+;/i);
  });

  it("writes two plain-text follow-ups per language with the report link", () => {
    for (const language of ["en", "de"] as const) {
      expect(AI_FOLLOW_UPS[language].map((f) => f.day)).toEqual([3, 7]);
      for (const { body } of AI_FOLLOW_UPS[language]) {
        expect(body).toContain("{{Company}}");
        expect(body).toContain("\nHenry\nNAVEGaid · navegaid.com\n");
        expect(body).toContain("\n{{Preview Link}}\n");
        expect(body).not.toMatch(/[<>]|&[a-z]+;/i);
        expect(body).toMatch(/\n--\nNAVEGaid, .+, Cyprus$/); // the postal address, as in the first email
      }
    }
  });

  it("renders Saleshandy merge tags for the sequence steps", () => {
    for (const language of ["en", "de"] as const) {
      const html = aiReadinessStepHtml("https://www.navegaid.com", language);
      expect(html).toContain('href="{{Preview Link}}"');
      expect(html).toContain("score-{{AI Score}}.png");
      expect(html).toContain("{{Company}}");
      expect(html).toContain(">{{Personal Line 1}}</p>");
    }
  });

  it("needs nothing Saleshandy's editor strips, so the sent email has the preview's phone layout", () => {
    for (const language of ["en", "de"] as const) {
      const html = aiReadinessStepHtml("https://www.navegaid.com", language);
      expect(html).not.toMatch(/<style|<!--|class=/);
      // Both 600px tables shrink with the screen.
      expect(html.match(/width="600"/g)).toHaveLength(2);
      expect(html.match(/width:600px;max-width:100%;/g)).toHaveLength(2);
    }
  });
});
