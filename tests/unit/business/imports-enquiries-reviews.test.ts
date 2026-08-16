import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { ENQUIRY_MAX_ATTACHMENTS } from "@/modules/enquiries/constants";
import {
  EnquiryValidationError,
  normalizeEnquiryTrackingToken,
  parseEnquiryFormData,
} from "@/modules/enquiries/validation";
import {
  CsvParseError,
  createCsv,
  createProductImportTemplate,
  escapeCsvCell,
  parseCsv,
} from "@/modules/imports/csv";
import { PRODUCT_IMPORT_REQUIRED_HEADERS } from "@/modules/imports/constants";
import type { ImportExistingIdentifiers, ImportTaxonomySnapshot } from "@/modules/imports/types";
import {
  ImportValidationError,
  checksumText,
  deserializeProductInput,
  validateProductImport,
} from "@/modules/imports/validation";
import {
  ReviewValidationError,
  normalizeRating,
  parseReviewFormData,
  parseReviewImages,
} from "@/modules/reviews/validation";

describe("CSV parsing and serialization", () => {
  it("escapes delimiters, quotes, and newlines", () => {
    expect(escapeCsvCell('Pearl, "Gold"')).toBe('"Pearl, ""Gold"""');
    expect(createCsv(["name", "note"], [["Ring", "line 1\nline 2"]])).toBe(
      'name,note\r\nRing,"line 1\nline 2"',
    );
  });

  it("parses BOMs, case-normalized headers, quoted commas, and source row numbers", () => {
    expect(parseCsv('\uFEFFName,NOTE\r\n"Pearl, ring","He said ""yes"""')).toEqual({
      headers: ["name", "note"],
      rows: [{ rowNumber: 2, values: { name: "Pearl, ring", note: 'He said "yes"' } }],
    });
  });

  it("rejects empty files, duplicate headers, missing headers, and unterminated quotes", () => {
    expect(() => parseCsv(" ")).toThrow(CsvParseError);
    expect(() => parseCsv("name,NAME\nA,B")).toThrow(/duplicate CSV header/i);
    expect(() => parseCsv("name,\nA,B")).toThrow(/every CSV column/i);
    expect(() => parseCsv('name\n"open')).toThrow(/unterminated/i);
  });

  it("builds a current template with every supported column", () => {
    const template = parseCsv(createProductImportTemplate());
    expect(template.headers).toEqual(expect.arrayContaining([...PRODUCT_IMPORT_REQUIRED_HEADERS]));
    expect(template.rows).toHaveLength(1);
  });

  it("neutralizes spreadsheet formula prefixes (=, +, -, @) when exporting CSV cells", () => {
    expect(escapeCsvCell("=1+1")).toBe("'=1+1");
    expect(escapeCsvCell("+SUM(A1:A2)")).toBe("'+SUM(A1:A2)");
    expect(escapeCsvCell("-10")).toBe("'-10");
    expect(escapeCsvCell("@cmd")).toBe("'@cmd");
  });
});

const emptyTaxonomy: ImportTaxonomySnapshot = {
  categoriesByPath: {},
  collectionsBySlug: {},
  materialsBySlug: {},
  colorsBySlug: {},
  tagsBySlug: {},
  labelsBySlug: {},
};

const noExisting: ImportExistingIdentifiers = {
  productSlugs: new Set(),
  productSkus: new Set(),
  productBarcodes: new Set(),
  variantSkus: new Set(),
  variantBarcodes: new Set(),
};

function minimalImportCsv(rows: readonly (readonly unknown[])[]) {
  return parseCsv(createCsv(PRODUCT_IMPORT_REQUIRED_HEADERS, rows));
}

describe("product import validation", () => {
  it("hashes source content deterministically", () => {
    expect(checksumText("abc")).toBe(
      "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad",
    );
  });

  it("normalizes a minimal draft product", () => {
    const preview = validateProductImport(
      minimalImportCsv([["Pearl Ring", "RING-1", "Default", "RING-1-A", "499.00"]]),
      emptyTaxonomy,
      noExisting,
    );
    expect(preview).toMatchObject({ totalSourceRows: 1, validProducts: 1, invalidProducts: 0 });
    expect(preview.rows[0]?.normalizedData).toMatchObject({
      name: "Pearl Ring",
      slug: "pearl-ring",
      baseSku: "RING-1",
      status: "DRAFT",
      variants: [{ sku: "RING-1-A", priceInPaise: 49_900, isDefault: true }],
    });
  });

  it("groups multiple variants by base SKU and rejects duplicate variant SKUs", () => {
    const preview = validateProductImport(
      minimalImportCsv([
        ["Pearl Ring", "RING-1", "Small", "RING-A", "499"],
        ["Pearl Ring", "RING-1", "Large", "RING-A", "599"],
      ]),
      emptyTaxonomy,
      noExisting,
    );
    expect(preview.rows).toHaveLength(1);
    expect(preview.invalidProducts).toBe(1);
    expect(preview.rows[0]?.errors.join(" ")).toMatch(/repeated in this file/i);
  });

  it("detects identifiers already present in the database", () => {
    const preview = validateProductImport(
      minimalImportCsv([["Pearl Ring", "RING-1", "Default", "RING-1-A", "499"]]),
      emptyTaxonomy,
      { ...noExisting, productSkus: new Set(["RING-1"]), variantSkus: new Set(["RING-1-A"]) },
    );
    expect(preview.rows[0]?.errors).toEqual(
      expect.arrayContaining([
        expect.stringMatching(/base SKU.*already exists/i),
        expect.stringMatching(/variant SKU.*already exists/i),
      ]),
    );
  });

  it("rejects missing and unknown columns and an empty data set", () => {
    expect(() =>
      validateProductImport({ headers: ["product_name"], rows: [] }, emptyTaxonomy, noExisting),
    ).toThrow(ImportValidationError);
    expect(() =>
      validateProductImport(
        { headers: [...PRODUCT_IMPORT_REQUIRED_HEADERS, "surprise"], rows: [] },
        emptyTaxonomy,
        noExisting,
      ),
    ).toThrow(/unknown CSV columns/i);
    expect(() =>
      validateProductImport(
        { headers: [...PRODUCT_IMPORT_REQUIRED_HEADERS], rows: [] },
        emptyTaxonomy,
        noExisting,
      ),
    ).toThrow(/no product rows/i);
  });

  it("restores serialized scheduling dates", () => {
    const result = deserializeProductInput({
      name: "Ring",
      slug: "ring",
      baseSku: "RING",
      status: "SCHEDULED",
      isFeatured: false,
      madeToOrder: false,
      customizable: false,
      categoryIds: [],
      collectionIds: [],
      materialIds: [],
      colorIds: [],
      tagIds: [],
      labelIds: [],
      seoKeywords: [],
      robotsNoIndex: false,
      robotsNoFollow: false,
      media: [],
      variants: [],
      scheduledAt: "2026-08-15T00:00:00.000Z",
    });
    expect(result.scheduledAt).toEqual(new Date("2026-08-15T00:00:00.000Z"));
  });
});

function validEnquiryForm() {
  const form = new FormData();
  form.set("type", "CUSTOMIZATION");
  form.set("customerName", " Ada Lovelace ");
  form.set("customerEmail", " ADA@EXAMPLE.COM ");
  form.set("message", "Please make this ring in a larger size.");
  form.set("quantity", "2");
  form.set("contactPreference", "EMAIL");
  form.set("budgetMin", "1000");
  form.set("budgetMax", "2000");
  form.set("desiredByDate", "2026-12-15");
  form.set("startedAt", String(Date.now() - 2_000));
  form.set("consent", "on");
  return form;
}

describe("enquiry validation", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-08-14T12:00:00.000Z"));
  });
  afterEach(() => vi.useRealTimers());

  it("parses contact preferences, budgets, dates, and consent", () => {
    const form = validEnquiryForm();
    const result = parseEnquiryFormData(form);
    expect(result).toMatchObject({
      type: "CUSTOMIZATION",
      customerName: "Ada Lovelace",
      customerEmail: "ada@example.com",
      quantity: 2,
      contactPreference: "EMAIL",
      budgetMinPaise: 100_000,
      budgetMaxPaise: 200_000,
      desiredByDate: new Date("2026-12-15T12:00:00.000Z"),
    });
  });

  it("rejects missing contact details, a honeypot, fast submissions, and missing consent", () => {
    const form = validEnquiryForm();
    form.delete("customerEmail");
    form.set("contactPreference", "PHONE");
    expect(() => parseEnquiryFormData(form)).toThrow(EnquiryValidationError);
    form.set("customerPhone", "9876543210");
    form.set("website", "spam.example");
    expect(() => parseEnquiryFormData(form)).toThrow(/highlighted/i);
    form.delete("website");
    form.set("startedAt", String(Date.now() - 100));
    expect(() => parseEnquiryFormData(form)).toThrow(/highlighted/i);
    form.set("startedAt", String(Date.now() - 2_000));
    form.delete("consent");
    expect(() => parseEnquiryFormData(form)).toThrow(/highlighted/i);
  });

  it("accepts valid reference images and rejects excessive attachment counts", () => {
    const form = validEnquiryForm();
    const attachment = {
      fileId: "file-1",
      name: "reference.jpg",
      url: "https://ik.imagekit.io/crafty/enquiries/reference.jpg",
      filePath: "/crafty/enquiries/reference.jpg",
      mimeType: "image/jpeg",
      sizeBytes: 1_024,
    };
    form.set("attachments", JSON.stringify([attachment]));
    expect(parseEnquiryFormData(form).attachments).toEqual([attachment]);
    form.set(
      "attachments",
      JSON.stringify(
        Array.from({ length: ENQUIRY_MAX_ATTACHMENTS + 1 }, (_, index) => ({
          ...attachment,
          fileId: `file-${index}`,
        })),
      ),
    );
    expect(() => parseEnquiryFormData(form)).toThrow(/highlighted/i);
  });

  it("normalizes only 32-character hexadecimal tracking tokens", () => {
    expect(normalizeEnquiryTrackingToken(" ABCDEF0123456789ABCDEF0123456789 ")).toBe(
      "abcdef0123456789abcdef0123456789",
    );
    expect(normalizeEnquiryTrackingToken("not-a-token")).toBeNull();
  });

  it("rejects impossible desired dates such as 2026-02-31 instead of rolling into March", () => {
    const form = validEnquiryForm();
    form.set("desiredByDate", "2026-02-31");
    expect(() => parseEnquiryFormData(form)).toThrow(/highlighted/i);
  });

  it("reports invalid attachment paths, MIME types, and sizes instead of silently dropping them", () => {
    const form = validEnquiryForm();
    const attachment = {
      fileId: "file-1",
      name: "reference.jpg",
      url: "https://ik.imagekit.io/crafty/enquiries/reference.jpg",
      filePath: "/crafty/enquiries/reference.jpg",
      mimeType: "image/jpeg",
      sizeBytes: 1_024,
    };

    form.set("attachments", JSON.stringify([{ ...attachment, filePath: "/other/reference.jpg" }]));
    expect(() => parseEnquiryFormData(form)).toThrow(/highlighted/i);
    form.set("attachments", JSON.stringify([{ ...attachment, mimeType: "application/pdf" }]));
    expect(() => parseEnquiryFormData(form)).toThrow(/highlighted/i);
    form.set("attachments", JSON.stringify([{ ...attachment, sizeBytes: -1 }]));
    expect(() => parseEnquiryFormData(form)).toThrow(/highlighted/i);
  });

  it("rejects unsupported enquiry types and contact preferences instead of silently changing them", () => {
    const form = validEnquiryForm();
    form.set("type", "SALES");
    expect(() => parseEnquiryFormData(form)).toThrow(/highlighted/i);
    form.set("type", "GENERAL");
    form.set("contactPreference", "FAX");
    expect(() => parseEnquiryFormData(form)).toThrow(/highlighted/i);
  });
});

describe("review validation", () => {
  it.each([
    [1, 1],
    ["5", 5],
    [0, null],
    [6, null],
    [2.5, null],
  ] as const)("normalizes rating %j", (input, expected) => {
    expect(normalizeRating(input)).toBe(expected);
  });

  it("parses unique HTTPS images in the review directory", () => {
    expect(
      parseReviewImages(
        JSON.stringify([
          {
            fileId: "file-1",
            name: "ring.jpg",
            url: "https://ik.imagekit.io/crafty/reviews/ring.jpg",
            filePath: "/crafty/reviews/ring.jpg",
            sizeBytes: 1234,
          },
        ]),
      ),
    ).toEqual([
      {
        fileId: "file-1",
        name: "ring.jpg",
        url: "https://ik.imagekit.io/crafty/reviews/ring.jpg",
        filePath: "/crafty/reviews/ring.jpg",
        sizeBytes: 1234,
      },
    ]);
  });

  it("rejects duplicate, insecure, and off-directory review images", () => {
    const image = {
      fileId: "file-1",
      name: "ring.jpg",
      url: "https://example.com/ring.jpg",
      filePath: "/crafty/reviews/ring.jpg",
    };
    expect(() => parseReviewImages(JSON.stringify([image, image]))).toThrow(ReviewValidationError);
    expect(() =>
      parseReviewImages(JSON.stringify([{ ...image, url: "http://example.com/ring.jpg" }])),
    ).toThrow(/HTTPS/i);
    expect(() =>
      parseReviewImages(JSON.stringify([{ ...image, filePath: "/other/ring.jpg" }])),
    ).toThrow(/path is invalid/i);
  });

  it("parses a complete review and optimistic-lock version", () => {
    const form = new FormData();
    form.set("displayName", "Ada");
    form.set("rating", "5");
    form.set("title", "Beautiful ring");
    form.set("body", "The finish and fit are both excellent.");
    form.set("imagesJson", "[]");
    form.set("version", "2");
    expect(parseReviewFormData("product-1", form)).toMatchObject({
      productId: "product-1",
      displayName: "Ada",
      rating: 5,
      version: 2,
    });
  });

  it("rejects undersized public review content", () => {
    const form = new FormData();
    form.set("displayName", "A");
    form.set("rating", "0");
    form.set("title", "No");
    form.set("body", "Too short");
    expect(() => parseReviewFormData("product-1", form)).toThrow(ReviewValidationError);
  });
});
