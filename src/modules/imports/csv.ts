import { PRODUCT_IMPORT_HEADERS } from "@/modules/imports/constants";

export type CsvSourceRow = Readonly<{
  rowNumber: number;
  values: Readonly<Record<string, string>>;
}>;

export type CsvDocument = Readonly<{
  headers: readonly string[];
  rows: readonly CsvSourceRow[];
}>;

export class CsvParseError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "CsvParseError";
  }
}

export function escapeCsvCell(value: unknown): string {
  const raw = value === null || value === undefined ? "" : String(value);
  const escaped = raw.replaceAll('"', '""');
  if (/^[=+\-@]/.test(raw)) return `'${escaped}`;
  return /[",\r\n]/.test(raw) ? `"${escaped}"` : escaped;
}

export function createCsv(
  headers: readonly string[],
  rows: readonly (readonly unknown[])[],
): string {
  return [
    headers.map(escapeCsvCell).join(","),
    ...rows.map((row) => row.map(escapeCsvCell).join(",")),
  ].join("\r\n");
}

export function parseCsv(text: string): CsvDocument {
  const source = text.replace(/^\uFEFF/, "");
  const matrix: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;

  for (let index = 0; index < source.length; index += 1) {
    const character = source[index];
    if (quoted) {
      if (character === '"') {
        if (source[index + 1] === '"') {
          cell += '"';
          index += 1;
        } else {
          quoted = false;
        }
      } else {
        cell += character;
      }
      continue;
    }

    if (character === '"' && cell.length === 0) {
      quoted = true;
    } else if (character === ",") {
      row.push(cell);
      cell = "";
    } else if (character === "\n" || character === "\r") {
      if (character === "\r" && source[index + 1] === "\n") index += 1;
      row.push(cell);
      if (row.some((value) => value.trim())) matrix.push(row);
      row = [];
      cell = "";
    } else {
      cell += character;
    }
  }

  if (quoted) throw new CsvParseError("The CSV contains an unterminated quoted value.");
  row.push(cell);
  if (row.some((value) => value.trim())) matrix.push(row);
  if (!matrix.length) throw new CsvParseError("The uploaded CSV is empty.");

  const headerRow = matrix[0];
  if (!headerRow) throw new CsvParseError("The uploaded CSV is empty.");
  const headers = headerRow.map((header) => header.trim().toLowerCase());
  if (!headers.length || headers.some((header) => !header)) {
    throw new CsvParseError("Every CSV column needs a header.");
  }
  const duplicates = headers.filter((header, index) => headers.indexOf(header) !== index);
  if (duplicates.length) {
    throw new CsvParseError(`Duplicate CSV header: ${duplicates[0]}.`);
  }

  const rows = matrix.slice(1).map((values, index) => ({
    rowNumber: index + 2,
    values: Object.fromEntries(
      headers.map((header, column) => [header, values[column]?.trim() ?? ""]),
    ),
  }));
  return { headers, rows };
}

export function createProductImportTemplate(): string {
  const example = [
    "Resin Daisy Earrings",
    "EAR-DAISY",
    "resin-daisy-earrings",
    "",
    "DRAFT",
    "Handmade resin earrings with lightweight floral detail.",
    "A cheerful pair made in small batches.",
    "Inspired by wildflowers.",
    "Keep dry and store separately.",
    "/earrings/stud-earrings",
    "/earrings|/earrings/stud-earrings",
    "summer-edit",
    "resin|stainless-steel",
    "yellow|white",
    "floral|handmade",
    "new-arrival",
    "true",
    "false",
    "true",
    "",
    "8",
    "28",
    "20",
    "4",
    "Resin Daisy Earrings | Crafty",
    "Shop handmade resin daisy earrings.",
    "resin earrings|floral jewellery",
    "",
    "false",
    "false",
    "imagekit-cover-file-id",
    "https://ik.imagekit.io/your_id/products/ear-daisy/cover.jpg",
    "Yellow resin daisy earrings",
    "imagekit-gallery-file-id-1|imagekit-gallery-file-id-2",
    "https://ik.imagekit.io/your_id/products/ear-daisy/side.jpg|https://ik.imagekit.io/your_id/products/ear-daisy/detail.jpg",
    "Side view|Close-up detail",
    "Yellow / Stainless steel",
    "EAR-DAISY-YEL",
    "",
    "499.00",
    "599.00",
    "180.00",
    "ACTIVE",
    "yellow",
    "stainless-steel",
    "8",
    "28",
    "20",
    "4",
    '{"finish":"glossy"}',
  ];
  return createCsv(PRODUCT_IMPORT_HEADERS, [example]);
}
