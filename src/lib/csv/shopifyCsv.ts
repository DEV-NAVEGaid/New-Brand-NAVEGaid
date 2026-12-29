import Papa from "papaparse";

export interface ShopifyCsvProduct {
  handle: string;
  rowIndexes: number[];
}

export interface ShopifyCsvCatalog {
  source: string;
  headers: string[];
  rows: string[][];
  products: ShopifyCsvProduct[];
  rawRows: RawCsvRow[];
}

interface RawCsvCell {
  start: number;
  end: number;
}

interface RawCsvRow {
  start: number;
  end: number;
  cells: RawCsvCell[];
}

export interface ShopifyCsvCellUpdate {
  rowIndex: number;
  column: string;
  value: string;
}

export interface ShopifyCsvEdits {
  cellUpdates?: ShopifyCsvCellUpdate[];
  /** Data row indexes left out of the serialized CSV. */
  removedRows?: number[];
}

export interface ProductOptimization {
  productIndex: number;
  after: {
    title?: string;
    descriptionHtml?: string;
    seoTitle?: string;
    seoDescription?: string;
  };
}

export interface ShopifyCatalogDiagnostics {
  totalProducts: number;
  messyVariantLabels: number;
  shipsFromOptions: number;
  missingSeoDescriptions: number;
  unidentifiedOptionCodes: number;
  unroundedPrices: number;
  duplicateVariants: number;
}

function scanCsvRows(source: string): RawCsvRow[] {
  const rows: RawCsvRow[] = [];
  let rowStart = 0;
  let cellStart = 0;
  let inQuotes = false;
  let cells: RawCsvCell[] = [];

  for (let index = 0; index < source.length; index += 1) {
    const character = source[index];

    if (character === '"') {
      if (inQuotes && source[index + 1] === '"') {
        index += 1;
      } else {
        inQuotes = !inQuotes;
      }
      continue;
    }

    if (!inQuotes && character === ",") {
      cells.push({ start: cellStart, end: index });
      cellStart = index + 1;
      continue;
    }

    if (!inQuotes && (character === "\r" || character === "\n")) {
      cells.push({ start: cellStart, end: index });
      if (character === "\r" && source[index + 1] === "\n") {
        index += 1;
      }
      rows.push({ start: rowStart, end: index + 1, cells });
      rowStart = index + 1;
      cellStart = index + 1;
      cells = [];
    }
  }

  if (rowStart < source.length) {
    cells.push({ start: cellStart, end: source.length });
    rows.push({ start: rowStart, end: source.length, cells });
  }

  return rows;
}

function encodeCsvCell(value: string): string {
  if (/[",\r\n]/.test(value) || /^\s|\s$/.test(value)) {
    return `"${value.replace(/"/g, '""')}"`;
  }
  return value;
}

export function parseShopifyCsv(source: string): ShopifyCsvCatalog {
  const parsed = Papa.parse<string[]>(source, {
    header: false,
    skipEmptyLines: false,
  });

  const fatalError = parsed.errors.find((error) => error.type !== "Delimiter");
  if (fatalError) {
    throw new Error(`Invalid CSV: ${fatalError.message}`);
  }

  const [rawHeaders = [], ...rows] = parsed.data;
  const headers = rawHeaders.map((header, index) =>
    index === 0 ? header.replace(/^\uFEFF/, "") : header,
  );
  const handleIndex = headers.indexOf("Handle");
  const titleIndex = headers.indexOf("Title");

  if (handleIndex === -1 || titleIndex === -1) {
    throw new Error("This is not a Shopify product export CSV.");
  }

  // Edits are written back at raw row positions, so both readers must agree on
  // the rows. A bare quote in an unquoted cell (`5" screen`) splits them apart;
  // Papa's extra empty row for a trailing newline is not a disagreement.
  const rawRows = scanCsvRows(source);
  const papaRows = parsed.data.length - (rows.at(-1)?.join("") === "" ? 1 : 0);
  if (rawRows.length !== papaRows) {
    throw new Error("Invalid CSV: a quote character inside a cell is not escaped.");
  }

  const productsByHandle = new Map<string, ShopifyCsvProduct>();
  rows.forEach((row, rowIndex) => {
    const handle = row[handleIndex]?.trim();
    if (!handle) return;

    const product = productsByHandle.get(handle);
    if (product) {
      product.rowIndexes.push(rowIndex);
    } else {
      productsByHandle.set(handle, { handle, rowIndexes: [rowIndex] });
    }
  });

  return {
    source,
    headers,
    rows,
    products: [...productsByHandle.values()],
    rawRows,
  };
}

export function serializeShopifyCsv(
  catalog: ShopifyCsvCatalog,
  edits: ShopifyCsvEdits = {},
): string {
  const updates = edits.cellUpdates ?? [];
  const removedRows = new Set(edits.removedRows);
  if (updates.length === 0 && removedRows.size === 0) return catalog.source;

  const updatesByRow = new Map<number, Map<number, string>>();
  for (const update of updates) {
    const columnIndex = catalog.headers.indexOf(update.column);
    if (columnIndex === -1) {
      throw new Error(`Shopify CSV column not found: ${update.column}`);
    }
    if (update.rowIndex < 0 || update.rowIndex >= catalog.rows.length) {
      throw new Error(`Shopify CSV row not found: ${update.rowIndex}`);
    }
    const rowUpdates = updatesByRow.get(update.rowIndex) ?? new Map();
    rowUpdates.set(columnIndex, update.value);
    updatesByRow.set(update.rowIndex, rowUpdates);
  }

  return catalog.rawRows
    .map((row, rawRowIndex) => {
      const dataRowIndex = rawRowIndex - 1;
      if (removedRows.has(dataRowIndex)) return "";
      const rowUpdates = updatesByRow.get(dataRowIndex);
      if (!rowUpdates) return catalog.source.slice(row.start, row.end);

      let cursor = row.start;
      let rendered = "";
      row.cells.forEach((cell, columnIndex) => {
        rendered += catalog.source.slice(cursor, cell.start);
        rendered += rowUpdates.has(columnIndex)
          ? encodeCsvCell(rowUpdates.get(columnIndex) ?? "")
          : catalog.source.slice(cell.start, cell.end);
        cursor = cell.end;
      });
      rendered += catalog.source.slice(cursor, row.end);
      return rendered;
    })
    .join("");
}

/**
 * Remove `product.metafields.*` columns from a Shopify CSV. Destination stores
 * only accept metafield values their own definitions support (taxonomy
 * attribute metafields are metaobject references — foreign free text fails
 * the whole row). Absent columns are safe for re-imports: Shopify leaves
 * untouched values intact. Returns the source unchanged when none exist.
 */
export function stripProductMetafieldColumns(source: string): string {
  const parsed = Papa.parse<string[]>(source, { header: false, skipEmptyLines: false });
  const rawRows = parsed.data;
  if (rawRows.length === 0) return source;
  const header = rawRows[0];
  const metafieldIndexes = header
    .map((name, index) => (name.includes("(product.metafields.") ? index : -1))
    .filter((index) => index >= 0);
  if (metafieldIndexes.length === 0) return source;
  const drop = new Set(metafieldIndexes);
  const rows = rawRows.map((row) => row.filter((_, index) => !drop.has(index)));
  return Papa.unparse(rows, { newline: "\r\n" });
}

export function sliceShopifyCsv(catalog: ShopifyCsvCatalog, limit: number): string {
  if (limit >= catalog.products.length) return catalog.source;
  const keep = catalog.products.slice(0, limit).flatMap((product) => product.rowIndexes);
  const header = catalog.rawRows[0];
  if (!header || catalog.rawRows.length !== catalog.rows.length + 1) {
    return Papa.unparse([catalog.headers, ...keep.map((rowIndex) => catalog.rows[rowIndex])], {
      newline: "\r\n",
    });
  }
  const parts = [catalog.source.slice(header.start, header.end)];
  for (const rowIndex of keep) {
    const raw = catalog.rawRows[rowIndex + 1];
    if (raw) parts.push(catalog.source.slice(raw.start, raw.end));
  }
  return parts.join("");
}

export function diagnoseShopifyCatalog(
  catalog: ShopifyCsvCatalog,
): ShopifyCatalogDiagnostics {
  const column = (name: string) => catalog.headers.indexOf(name);
  const optionNameIndexes = [1, 2, 3]
    .map((number) => column(`Option${number} Name`))
    .filter((index) => index >= 0);
  const optionValueIndexes = [1, 2, 3]
    .map((number) => column(`Option${number} Value`))
    .filter((index) => index >= 0);
  const seoDescriptionIndex = column("SEO Description");
  const variantPriceIndex = column("Variant Price");
  const opaqueCode = /^(?:[a-z]{1,3}\d{1,4}|\d{2,4}[a-z]{1,3})$/i;

  const diagnostics: ShopifyCatalogDiagnostics = {
    totalProducts: catalog.products.length,
    messyVariantLabels: 0,
    shipsFromOptions: 0,
    missingSeoDescriptions: 0,
    unidentifiedOptionCodes: 0,
    unroundedPrices: 0,
    duplicateVariants: 0,
  };

  for (const product of catalog.products) {
    const rows = product.rowIndexes.map((rowIndex) => catalog.rows[rowIndex]);
    const primaryRow = rows[0] ?? [];
    const optionValues = rows.flatMap((row) =>
      optionValueIndexes.map((index) => row[index]?.trim()).filter(Boolean),
    );
    const hasOpaqueCode = optionValues.some((value) => opaqueCode.test(value));

    if (
      optionNameIndexes.some(
        (index) => primaryRow[index]?.trim().toLowerCase() === "ships from",
      )
    ) {
      diagnostics.shipsFromOptions += 1;
    }
    if (!primaryRow[seoDescriptionIndex]?.trim()) {
      diagnostics.missingSeoDescriptions += 1;
    }
    if (hasOpaqueCode || optionValues.some((value) => /[_|]/.test(value))) {
      diagnostics.messyVariantLabels += 1;
    }
    if (hasOpaqueCode) {
      diagnostics.unidentifiedOptionCodes += 1;
    }
    if (
      variantPriceIndex >= 0 &&
      rows.some((row) => {
        const value = row[variantPriceIndex]?.trim();
        if (!value) return false;
        const price = Number(value);
        return Number.isFinite(price) && Math.round(price * 100) % 100 !== 99;
      })
    ) {
      diagnostics.unroundedPrices += 1;
    }

    if (duplicateVariantRows(catalog, product).length > 0) {
      diagnostics.duplicateVariants += 1;
    }
  }

  return diagnostics;
}

/**
 * Variant rows (SKU or price set) whose option values repeat an earlier
 * variant of the same product; Shopify rejects imports with duplicate
 * variants. Values are compared as they are exported, without the Ships From
 * option, so S/China and S/US count as one "S". The first occurrence is kept,
 * so the primary row is never one.
 */
export function duplicateVariantRows(catalog: ShopifyCsvCatalog, product: ShopifyCsvProduct): number[] {
  const column = (name: string) => catalog.headers.indexOf(name);
  const skuIndex = column("Variant SKU");
  const priceIndex = column("Variant Price");
  const primaryRow = catalog.rows[product.rowIndexes[0]] ?? [];
  const optionValueIndexes = [1, 2, 3]
    .filter((number) => primaryRow[column(`Option${number} Name`)]?.trim().toLowerCase() !== "ships from")
    .map((number) => column(`Option${number} Value`))
    .filter((index) => index >= 0);
  const seen = new Set<string>();

  return product.rowIndexes.filter((rowIndex) => {
    const row = catalog.rows[rowIndex] ?? [];
    if (!row[skuIndex]?.trim() && !row[priceIndex]?.trim()) return false;
    const key = optionValueIndexes.map((index) => row[index]?.trim()).join("\u0000");
    const repeat = seen.has(key);
    seen.add(key);
    return repeat;
  });
}

/** Shopify gift cards are functional products (the balance a customer buys). */
export function isGiftCardProduct(catalog: ShopifyCsvCatalog, productIndex: number): boolean {
  const giftIndex = catalog.headers.indexOf("Gift Card");
  if (giftIndex < 0) return false;
  const primaryRow = catalog.rows[catalog.products[productIndex].rowIndexes[0]] ?? [];
  return primaryRow[giftIndex]?.trim().toUpperCase() === "TRUE";
}

// The columns of an image-only row, the shape Shopify exports extra images in.
const IMAGE_ROW_COLUMNS = new Set(["Handle", "Image Src", "Image Position", "Image Alt Text"]);

export interface DeterministicEditOptions {
  /** Shopify's current Standard Product Taxonomy leaf names. */
  validCategories?: Set<string>;
  /** Rewrite variant prices to end in .99. Changes what customers pay, so off unless asked for. */
  roundPrices?: boolean;
}

/**
 * Deterministic cell edits. `validCategories` optionally carries Shopify's
 * current Standard Product Taxonomy leaf names: any `Product Category` value
 * outside it is blanked so re-imports skip them cleanly (Shopify ignores
 * invalid categories with a warning). Absent set = categories untouched.
 * Duplicate variant rows are removed, or emptied to an image-only row when
 * they carry an image.
 */
export function buildDeterministicEdits(
  catalog: ShopifyCsvCatalog,
  { validCategories, roundPrices = false }: DeterministicEditOptions = {},
): ShopifyCsvEdits {
  const updates = new Map<string, ShopifyCsvCellUpdate>();
  const removedRows: number[] = [];
  const column = (name: string) => catalog.headers.indexOf(name);
  const addUpdate = (rowIndex: number, columnName: string, value: string) => {
    const columnIndex = column(columnName);
    if (columnIndex < 0 || catalog.rows[rowIndex]?.[columnIndex] === value) return;
    updates.set(`${rowIndex}:${columnName}`, { rowIndex, column: columnName, value });
  };

  const priceIndex = column("Variant Price");
  const categoryIndex = column("Product Category");
  const imageIndex = column("Image Src");
  for (const [productIndex, product] of catalog.products.entries()) {
    const primaryRow = catalog.rows[product.rowIndexes[0]] ?? [];
    const duplicates = new Set(duplicateVariantRows(catalog, product));

    const giftCard = isGiftCardProduct(catalog, productIndex);

    if (validCategories && categoryIndex >= 0) {
      const category = primaryRow[categoryIndex]?.trim();
      if (category && !validCategories.has(category)) {
        addUpdate(product.rowIndexes[0], "Product Category", "");
      }
    }

    const retainedOptions = [1, 2, 3].filter((optionNumber) => {
      const nameIndex = column(`Option${optionNumber} Name`);
      const valueIndex = column(`Option${optionNumber} Value`);
      if (nameIndex < 0 || valueIndex < 0) return false;
      const name = primaryRow[nameIndex]?.trim();
      return Boolean(name && name.toLowerCase() !== "ships from");
    });

    for (const rowIndex of product.rowIndexes) {
      if (duplicates.has(rowIndex)) {
        if (catalog.rows[rowIndex]?.[imageIndex]?.trim()) {
          catalog.headers.forEach((name) => {
            if (!IMAGE_ROW_COLUMNS.has(name)) addUpdate(rowIndex, name, "");
          });
        } else {
          removedRows.push(rowIndex);
        }
        continue;
      }

      retainedOptions.forEach((sourceOption, targetIndex) => {
        const targetOption = targetIndex + 1;
        const sourceNameIndex = column(`Option${sourceOption} Name`);
        const sourceValueIndex = column(`Option${sourceOption} Value`);
        addUpdate(
          rowIndex,
          `Option${targetOption} Name`,
          catalog.rows[rowIndex]?.[sourceNameIndex] ?? "",
        );
        addUpdate(
          rowIndex,
          `Option${targetOption} Value`,
          catalog.rows[rowIndex]?.[sourceValueIndex] ?? "",
        );
      });

      for (let targetOption = retainedOptions.length + 1; targetOption <= 3; targetOption += 1) {
        addUpdate(rowIndex, `Option${targetOption} Name`, "");
        addUpdate(rowIndex, `Option${targetOption} Value`, "");
      }

      const rawPrice = roundPrices && catalog.rows[rowIndex]?.[priceIndex]?.trim();
      // Gift card values are functional (the balance a customer buys); never
      // re-price them.
      if (rawPrice && !giftCard) {
        const price = Number(rawPrice);
        if (Number.isFinite(price) && Math.round(price * 100) % 100 !== 99) {
          addUpdate(
            rowIndex,
            "Variant Price",
            Math.max(0, Math.ceil(price) - 0.01).toFixed(2),
          );
        }
      }
    }
  }

  return { cellUpdates: [...updates.values()], removedRows };
}

export function buildAiEdits(
  catalog: ShopifyCsvCatalog,
  optimizations: ProductOptimization[],
): ShopifyCsvEdits {
  const fields: Array<[keyof ProductOptimization["after"], string]> = [
    ["title", "Title"],
    ["descriptionHtml", "Body (HTML)"],
    ["seoTitle", "SEO Title"],
    ["seoDescription", "SEO Description"],
  ];
  const cellUpdates: ShopifyCsvCellUpdate[] = [];

  for (const optimization of optimizations) {
    const product = catalog.products[optimization.productIndex];
    if (!product) continue;
    const rowIndex = product.rowIndexes[0];
    for (const [key, column] of fields) {
      const value = optimization.after[key];
      if (typeof value === "string" && catalog.headers.includes(column)) {
        cellUpdates.push({ rowIndex, column, value });
      }
    }
  }

  return { cellUpdates };
}

export function mergeShopifyEdits(...edits: ShopifyCsvEdits[]): ShopifyCsvEdits {
  const merged = new Map<string, ShopifyCsvCellUpdate>();
  for (const edit of edits) {
    for (const update of edit.cellUpdates ?? []) {
      merged.set(`${update.rowIndex}:${update.column}`, update);
    }
  }
  return {
    cellUpdates: [...merged.values()],
    removedRows: edits.flatMap((edit) => edit.removedRows ?? []),
  };
}
