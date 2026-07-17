import type { ProductInput } from "@/modules/products/types";

export type SerializableProductInput = Omit<ProductInput, "scheduledAt"> &
  Readonly<{ scheduledAt?: string }>;

export type ImportTaxonomySnapshot = Readonly<{
  categoriesByPath: Readonly<Record<string, string>>;
  collectionsBySlug: Readonly<Record<string, string>>;
  materialsBySlug: Readonly<Record<string, string>>;
  colorsBySlug: Readonly<Record<string, string>>;
  tagsBySlug: Readonly<Record<string, string>>;
  labelsBySlug: Readonly<Record<string, string>>;
}>;

export type ImportExistingIdentifiers = Readonly<{
  productSlugs: ReadonlySet<string>;
  productSkus: ReadonlySet<string>;
  productBarcodes: ReadonlySet<string>;
  variantSkus: ReadonlySet<string>;
  variantBarcodes: ReadonlySet<string>;
}>;

export type ImportPreviewRow = Readonly<{
  sourceRowNumbers: readonly number[];
  baseSku: string;
  productName: string;
  rawData: Readonly<Record<string, unknown>>;
  normalizedData?: SerializableProductInput;
  errors: readonly string[];
}>;

export type ImportPreview = Readonly<{
  totalSourceRows: number;
  rows: readonly ImportPreviewRow[];
  validProducts: number;
  invalidProducts: number;
}>;

export type ImportJobListItem = Readonly<{
  id: string;
  filename: string;
  status: "VALIDATED" | "INVALID" | "PROCESSING" | "COMPLETED" | "FAILED" | "CANCELLED";
  totalSourceRows: number;
  totalProducts: number;
  validProducts: number;
  invalidProducts: number;
  importedProducts: number;
  createdByName: string;
  createdAt: Date;
  committedAt: Date | null;
}>;

export type ImportJobDetail = ImportJobListItem &
  Readonly<{
    sizeBytes: number;
    checksum: string;
    failureMessage: string | null;
    rows: readonly Readonly<{
      id: string;
      sourceRowNumbers: readonly number[];
      baseSku: string;
      productName: string;
      status: "VALID" | "INVALID" | "IMPORTED" | "FAILED" | "SKIPPED";
      errors: readonly string[];
      productId: string | null;
    }>[];
  }>;
