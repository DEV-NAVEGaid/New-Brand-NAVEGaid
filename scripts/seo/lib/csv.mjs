/**
 * Minimal CSV read/write helpers for the NAVEGAID SEO audit.
 * Every cell is quoted, line endings are "\n", files are UTF-8 with a
 * trailing newline so repeated runs stay byte-comparable.
 */

import { readFile, writeFile } from "node:fs/promises";

export function csvCell(value) {
  return `"${String(value ?? "").replace(/"/g, '""')}"`;
}

export function toCsvRow(cells) {
  return cells.map(csvCell).join(",");
}

export async function writeCsv(file, header, rows) {
  const lines = [toCsvRow(header), ...rows.map(toCsvRow)];
  await writeFile(file, `${lines.join("\n")}\n`, "utf8");
}

/** RFC 4180 parser (quotes, embedded commas, embedded newlines). Returns the
 * header separately so a file can be rewritten with exactly the schema it had. */
export function parseCsvRecords(input) {
  // Excel's "CSV UTF-8" and PowerShell redirection both write a BOM. Left in
  // place it becomes part of the first header name, so every lookup on that
  // column silently returns undefined instead of failing loudly.
  const text = input.charCodeAt(0) === 0xfeff ? input.slice(1) : input;
  const records = [];
  let record = [];
  let field = "";
  let quoted = false;

  for (let i = 0; i < text.length; i++) {
    const char = text[i];
    if (quoted) {
      if (char === '"') {
        if (text[i + 1] === '"') {
          field += '"';
          i++;
        } else {
          quoted = false;
        }
      } else {
        field += char;
      }
      continue;
    }
    if (char === '"') {
      quoted = true;
    } else if (char === ",") {
      record.push(field);
      field = "";
    } else if (char === "\n" || char === "\r") {
      if (char === "\r" && text[i + 1] === "\n") i++;
      record.push(field);
      field = "";
      records.push(record);
      record = [];
    } else {
      field += char;
    }
  }
  if (field !== "" || record.length) {
    record.push(field);
    records.push(record);
  }

  const [header = [], ...body] = records.filter((r) => r.length > 1 || r[0] !== "");
  return { header, rows: body };
}

export function parseCsv(text) {
  const { header, rows } = parseCsvRecords(text);
  return rows.map((cells) =>
    Object.fromEntries(header.map((key, index) => [key, cells[index] ?? ""])),
  );
}

/** Reads a CSV file into row objects. A missing file is not an error: it means
 * "this data source did not run", and the report degrades to the sources it has. */
export async function readCsv(file) {
  try {
    return parseCsv(await readFile(file, "utf8"));
  } catch (err) {
    if (err.code === "ENOENT") return null;
    throw err;
  }
}

/** Same, but keeps the column order so the file can be rewritten unchanged. */
export async function readCsvWithHeader(file) {
  try {
    return parseCsvRecords(await readFile(file, "utf8"));
  } catch (err) {
    if (err.code === "ENOENT") return null;
    throw err;
  }
}
