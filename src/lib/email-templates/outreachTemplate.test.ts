import { describe, expect, it } from "vitest";
import { outreachLanguage } from "./outreachCopy";
import { outreachEmail, outreachStepHtml } from "./outreachTemplate";

const input = {
  businessName: "Rosen & Söhne <Atelier>",
  personalLine: "— rated 4.8 stars from 120 reviews —",
  previewUrl: "https://navegaid.github.io/previews/rosen/?a=1&b=2",
  siteUrl: "https://www.navegaid.com/",
};

describe("the outreach email", () => {
  it("escapes the prospect's values and links the button and mockup to the preview", () => {
    const { subject, html } = outreachEmail(input);
    expect(subject).toBe("A website for Rosen & Söhne <Atelier>");
    expect(html).not.toContain("<Atelier>");
    expect(html).toContain("Rosen &#38; Söhne &#60;Atelier&#62;");
    expect(html.match(/href="https:\/\/navegaid\.github\.io\/previews\/rosen\/\?a=1&#38;b=2"/g)).toHaveLength(2);
    expect(html).toContain('src="https://navegaid.github.io/previews/rosen/preview.jpg"');
    expect(outreachStepHtml("https://www.navegaid.com")).toContain('src="{{Preview Link}}preview.jpg"');
    expect(html).toContain("on Google — rated 4.8 stars from 120 reviews — but couldn&#39;t find");
  });

  it("drops the personal clause without one, and links unsubscribe only when given", () => {
    const { html, text } = outreachEmail({ ...input, personalLine: null });
    expect(html).toContain("on Google  but couldn&#39;t find a website for you.");
    expect(html).not.toContain("unsubscribe");
    expect(text).toContain(input.previewUrl);
    expect(text).toContain("1090 Nicosia, Cyprus");
    expect(outreachEmail({ ...input, unsubscribeUrl: "https://x.test/u" }).html).toContain('href="https://x.test/u"');
  });

  it("renders Saleshandy merge tags for the sequence step", () => {
    const html = outreachStepHtml("https://www.navegaid.com");
    expect(html).toContain('href="{{Preview Link}}"');
    expect(html).toContain("Hi {{Company}} team,");
    expect(html).toContain("on Google {{Personal Line 1}} but couldn&#39;t find");
  });
});

describe("the outreach email in other languages", () => {
  it("writes the step, subject and lang attribute in the lead's language", () => {
    const de = outreachEmail({ ...input, businessName: "Rosen Atelier", personalLine: "– mit 4,8 Sternen –", language: "de" });
    expect(de.subject).toBe("Eine Website für Rosen Atelier");
    expect(de.html).toContain('<html lang="de"');
    expect(de.html).toContain("bei Google – mit 4,8 Sternen – entdeckt");
    expect(de.html).toContain("https://www.navegaid.com/de/booking");
    expect(outreachStepHtml("https://www.navegaid.com", "fr")).toContain("Bonjour l’équipe {{Company}},");
    expect(outreachStepHtml("https://www.navegaid.com", "nl")).toContain("https://www.navegaid.com/en/about");
    expect(outreachStepHtml("https://www.navegaid.com", "id")).toContain("Halo tim {{Company}},");
    const ar = outreachStepHtml("https://www.navegaid.com", "ar");
    expect(ar).toContain("مرحبًا فريق {{Company}}،");
    expect(ar.match(/<table role="presentation" dir="rtl"/g)).toHaveLength(2);
    expect(outreachStepHtml("https://www.navegaid.com", "en")).not.toContain('dir="rtl"');
    expect(outreachStepHtml("https://www.navegaid.com", "intl")).toContain('<html lang="en"');
    expect(outreachStepHtml("https://www.navegaid.com", "intl")).toContain("Hello {{Company}} team,");
  });

  it("picks the language from the Language column, then the country, else English", () => {
    expect(outreachLanguage({ language: "Deutsch", country: "GB" })).toBe("de");
    expect(outreachLanguage({ language: "Nederlands" })).toBe("nl");
    expect(outreachLanguage({ language: "Bahasa Indonesia" })).toBe("id");
    expect(outreachLanguage({ language: "Français" })).toBe("fr");
    expect(outreachLanguage({ language: "", country: "AT" })).toBe("de");
    expect(outreachLanguage({ language: "Español", country: "ES" })).toBe("intl");
    expect(outreachLanguage({ language: "English", country: "GB" })).toBe("en");
    expect(outreachLanguage({ language: "English", country: "US" })).toBe("en");
    expect(outreachLanguage({ language: "English" })).toBe("en");
    expect(outreachLanguage({ country: "CH" })).toBe("intl");
    expect(outreachLanguage({ language: "Arabic", country: "AE" })).toBe("ar");
    expect(outreachLanguage({ language: "English", country: "AE" })).toBe("intl");
    expect(outreachLanguage({ country: "SA" })).toBe("ar");
  });
});
