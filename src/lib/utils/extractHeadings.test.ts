import { describe, expect, it } from "vitest";
import en from "../../../messages/en.json";
import de from "../../../messages/de.json";
import { extractFaq } from "./extractHeadings";

describe("extractFaq", () => {
  it("reads the question/answer pairs under the FAQ heading only", () => {
    const content = [
      "## Intro",
      "### Not a question",
      "Body.",
      "## Frequently asked questions",
      "### Can I keep my `/products/` URLs?",
      "Not exactly, see the [guide](/en/blog/x).",
      "### Second?",
      "Yes.",
      "## Planning your move?",
      "### Not a question either",
      "Text.",
    ].join("\n\n");

    expect(extractFaq(content)).toEqual([
      { question: "Can I keep my /products/ URLs?", answer: "Not exactly, see the guide." },
      { question: "Second?", answer: "Yes." },
    ]);
  });

  it("returns nothing for posts without an FAQ", () => {
    expect(extractFaq("## Intro\n\nBody.")).toEqual([]);
  });

  it("finds all five FAQs in the WooCommerce migration post", () => {
    const post = en.BlogPage.posts["woocommerce-to-shopify-migration-seo"];
    expect(extractFaq(post.content).map((q) => q.question)).toEqual([
      "Will I lose my Google rankings when I move from WooCommerce to Shopify?",
      "Can I keep my existing URLs?",
      "How long does a WooCommerce to Shopify migration take?",
      "How much does it cost?",
      "Can I do the migration myself?",
    ]);
  });

  it("finds the same five FAQs in the German version", () => {
    const post = de.BlogPage.posts["woocommerce-to-shopify-migration-seo"];
    expect(extractFaq(post.content)).toHaveLength(5);
  });
});
