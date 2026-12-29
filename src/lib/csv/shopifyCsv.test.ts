import { describe, expect, it } from "vitest";
import {
  buildAiEdits,
  buildDeterministicEdits,
  diagnoseShopifyCatalog,
  mergeShopifyEdits,
  parseShopifyCsv,
  serializeShopifyCsv,
  sliceShopifyCsv,
  stripProductMetafieldColumns,
} from "./shopifyCsv";

const SHOPIFY_CSV =
  '\uFEFFHandle,Title,Body (HTML),Vendor,Type,Tags,Option1 Name,Option1 Value,Option2 Name,Option2 Value,Variant SKU,Variant Price,SEO Title,SEO Description,Image Src\r\n' +
  'cotton-shirt,"Cotton, Shirt",<p>Soft</p>,Acme,Shirts,"cotton,summer",Size,S,Ships From,China,SHIRT-S-CN,10.00,,,https://img/one.jpg\r\n' +
  'cotton-shirt,,,,,,Size,M,Ships From,US,SHIRT-M-US,12.50,,,,\r\n' +
  'cotton-shirt,,,,,,,,,,,,,,https://img/two.jpg\r\n' +
  'mug,Ceramic Mug,,Acme,Home,,Title,Default Title,,,MUG-1,8.99,Ceramic Mug,Handmade mug,\r\n';

const MESSY_CSV =
  "Handle,Title,Body (HTML),Vendor,Type,Tags,Option1 Name,Option1 Value,Option2 Name,Option2 Value,Variant SKU,Variant Price,SEO Title,SEO Description\n" +
  "coded-shirt,Coded Shirt,,Acme,Shirts,,Color,A14,Ships From,China,CODE-CN,10.00,,\n" +
  "coded-shirt,,,,,,Color,Blue,Ships From,US,CODE-US,12.50,,\n" +
  "clean-mug,Clean Mug,,Acme,Home,,Title,Default Title,,,MUG,8.99,Clean Mug,Handmade mug\n";

describe("Shopify CSV adapter", () => {
  it("round-trips an untouched Shopify export byte for byte", () => {
    const catalog = parseShopifyCsv(SHOPIFY_CSV);

    expect(catalog.products).toHaveLength(2);
    expect(serializeShopifyCsv(catalog)).toBe(SHOPIFY_CSV);
  });

  it("rewrites only explicitly selected cells", () => {
    const catalog = parseShopifyCsv(SHOPIFY_CSV);
    const output = serializeShopifyCsv(catalog, {
      cellUpdates: [
        { rowIndex: 0, column: "Title", value: "Organic Cotton Shirt" },
        {
          rowIndex: 0,
          column: "SEO Description",
          value: "Soft organic cotton shirt for everyday wear.",
        },
      ],
    });

    const expected = SHOPIFY_CSV.replace(
      'cotton-shirt,"Cotton, Shirt",<p>Soft</p>,Acme,Shirts,"cotton,summer",Size,S,Ships From,China,SHIRT-S-CN,10.00,,,https://img/one.jpg',
      'cotton-shirt,Organic Cotton Shirt,<p>Soft</p>,Acme,Shirts,"cotton,summer",Size,S,Ships From,China,SHIRT-S-CN,10.00,,Soft organic cotton shirt for everyday wear.,https://img/one.jpg',
    );

    expect(output).toBe(expected);
  });

  it("quantifies catalog problems by affected product", () => {
    const diagnostics = diagnoseShopifyCatalog(parseShopifyCsv(MESSY_CSV));

    expect(diagnostics).toEqual({
      totalProducts: 2,
      messyVariantLabels: 1,
      shipsFromOptions: 1,
      missingSeoDescriptions: 1,
      unidentifiedOptionCodes: 1,
      unroundedPrices: 1,
      duplicateVariants: 0,
    });
  });

  it("leaves every price alone unless rounding is asked for", () => {
    const catalog = parseShopifyCsv(SHOPIFY_CSV);
    for (const options of [undefined, {}, { roundPrices: false }]) {
      const cleaned = parseShopifyCsv(serializeShopifyCsv(catalog, buildDeterministicEdits(catalog, options)));
      expect(cleaned.rows.map((row) => row[11])).toEqual(catalog.rows.map((row) => row[11]));
    }
  });

  it("rounds prices when asked and removes Ships From without deleting Shopify's default variant", () => {
    const catalog = parseShopifyCsv(SHOPIFY_CSV);
    const output = serializeShopifyCsv(catalog, buildDeterministicEdits(catalog, { roundPrices: true }));
    const cleaned = parseShopifyCsv(output);

    expect(cleaned.rows[0][8]).toBe("");
    expect(cleaned.rows[0][9]).toBe("");
    expect(cleaned.rows[1][8]).toBe("");
    expect(cleaned.rows[1][9]).toBe("");
    expect(cleaned.rows[0][11]).toBe("9.99");
    expect(cleaned.rows[1][11]).toBe("12.99");
    expect(cleaned.rows[3][6]).toBe("Title");
    expect(cleaned.rows[3][7]).toBe("Default Title");
    expect(output).toContain(
      "cotton-shirt,,,,,,,,,,,,,,https://img/two.jpg\r\n",
    );
  });

  it("removes duplicate variants, keeping the first and any image a duplicate carried", () => {
    const header = "Handle,Title,Option1 Name,Option1 Value,Variant SKU,Variant Price,Image Src,Image Position\n";
    const withDuplicates =
      header +
      "tee,Tee,Size,S,TEE-S,9.99,https://img/one.jpg,1\n" +
      "tee,,,M,TEE-M,9.99,,\n" +
      "tee,,,S,TEE-S2,9.99,https://img/two.jpg,2\n" +
      "tee,,,M,TEE-M2,9.99,,\n";
    const catalog = parseShopifyCsv(withDuplicates);

    expect(diagnoseShopifyCatalog(catalog).duplicateVariants).toBe(1);
    expect(serializeShopifyCsv(catalog, buildDeterministicEdits(catalog))).toBe(
      header +
        "tee,Tee,Size,S,TEE-S,9.99,https://img/one.jpg,1\n" +
        "tee,,,M,TEE-M,9.99,,\n" +
        "tee,,,,,,https://img/two.jpg,2\n",
    );
  });

  it("removes variants that only differed by the Ships From option it drops", () => {
    const header = "Handle,Title,Option1 Name,Option1 Value,Option2 Name,Option2 Value,Variant SKU,Variant Price\n";
    const catalog = parseShopifyCsv(
      header +
        "tee,Tee,Size,S,Ships From,China,TEE-S-CN,9.99\n" +
        "tee,,,S,,US,TEE-S-US,9.99\n" +
        "tee,,,M,,China,TEE-M-CN,9.99\n",
    );

    expect(diagnoseShopifyCatalog(catalog).duplicateVariants).toBe(1);
    expect(serializeShopifyCsv(catalog, buildDeterministicEdits(catalog))).toBe(
      header + "tee,Tee,Size,S,,,TEE-S-CN,9.99\n" + "tee,,,M,,,TEE-M-CN,9.99\n",
    );
  });

  it("rejects a bare quote that would make the rewritten rows drift", () => {
    expect(() =>
      parseShopifyCsv('Handle,Title\nt,T 5" screen\nt2,Other\nt3,Third\n'),
    ).toThrow(/quote/);
  });

  it("writes AI fields only to each product's primary row", () => {
    const catalog = parseShopifyCsv(SHOPIFY_CSV);
    const output = serializeShopifyCsv(
      catalog,
      mergeShopifyEdits(
        buildDeterministicEdits(catalog),
        buildAiEdits(catalog, [
          {
            productIndex: 0,
            after: {
              title: "Organic Shirt",
              descriptionHtml: "<p>Better copy</p>",
              seoTitle: "Organic Shirt | Store",
              seoDescription: "A better shirt.",
            },
          },
        ]),
      ),
    );

    const reparsed = parseShopifyCsv(output);
    const title = reparsed.headers.indexOf("Title");
    expect(reparsed.rows[0][title]).toBe("Organic Shirt");
    expect(reparsed.rows[1][title]).toBe("");
    expect(output).toContain("https://img/two.jpg");
  });

  it("truncates to the first N products while keeping their variant and image rows", () => {
    const output = sliceShopifyCsv(parseShopifyCsv(SHOPIFY_CSV), 1);
    const reparsed = parseShopifyCsv(output);

    expect(reparsed.products).toHaveLength(1);
    expect(reparsed.products[0].handle).toBe("cotton-shirt");
    expect(reparsed.products[0].rowIndexes).toHaveLength(3);
    expect(output).toContain("https://img/two.jpg");
    expect(output).not.toContain("Ceramic Mug");
  });

  it("blanks product categories outside Shopify's taxonomy when a valid set is given", () => {
    const withCategory =
      "Handle,Title,Product Category,Type,Variant Price\n" +
      "cleanser,Face Wash,Health & Beauty > Personal Care > Cosmetics > Skin Care > Facial Cleansers,Facial Cleanser,35.00\n" +
      "toner,Face Toner,Health & Beauty > Personal Care > Cosmetics > Skin Care > Toners,Face Toner,21.50\n";
    const catalog = parseShopifyCsv(withCategory);
    const valid = new Set([
      "Health & Beauty > Personal Care > Cosmetics > Skin Care > Facial Cleansers",
    ]);

    const output = serializeShopifyCsv(catalog, buildDeterministicEdits(catalog, { validCategories: valid }));
    const reparsed = parseShopifyCsv(output);
    const categoryIndex = reparsed.headers.indexOf("Product Category");
    expect(reparsed.rows[0][categoryIndex]).toBe(
      "Health & Beauty > Personal Care > Cosmetics > Skin Care > Facial Cleansers",
    );
    expect(reparsed.rows[1][categoryIndex]).toBe("");

    // Without a valid set the categories are untouched.
    expect(serializeShopifyCsv(catalog, buildDeterministicEdits(catalog))).toBe(withCategory);
  });

  it("never re-prices gift cards", () => {
    const withGiftCard =
      "Handle,Title,Gift Card,Type,Variant Price\n" +
      "gift-card,Store Gift Card,TRUE,Gift Card,25.00\n" +
      "cleanser,Face Wash,,Facial Cleanser,35.00\n";
    const catalog = parseShopifyCsv(withGiftCard);

    const output = serializeShopifyCsv(catalog, buildDeterministicEdits(catalog, { roundPrices: true }));
    expect(output).toContain("TRUE,Gift Card,25.00");
    expect(output).toContain("Facial Cleanser,34.99");
  });

  it("strips product metafield columns while keeping everything else", () => {
    const withMetafields =
      "Handle,Title,Variant Price,Active ingredient (product.metafields.shopify.active-ingredient),SEO Title\n" +
      "cleanser,Face Wash,34.99,oat,Clean\n";

    const stripped = stripProductMetafieldColumns(withMetafields);
    const reparsed = parseShopifyCsv(stripped);
    expect(reparsed.headers).not.toContain("Active ingredient (product.metafields.shopify.active-ingredient)");
    expect(reparsed.rows[0][reparsed.headers.indexOf("Title")]).toBe("Face Wash");

    // No metafield columns: byte-for-byte unchanged.
    expect(stripProductMetafieldColumns(SHOPIFY_CSV)).toBe(SHOPIFY_CSV);
  });
});
