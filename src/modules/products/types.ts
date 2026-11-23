import type { MediaAssetInput } from "@/modules/categories/types";
import type {
  EditableProductStatus,
  EditableVariantStatus,
  ProductStatusValue,
} from "@/modules/products/constants";

export type ProductMediaRole = "COVER" | "HOVER" | "GALLERY" | "DETAIL";

export type ProductMediaInput = MediaAssetInput &
  Readonly<{
    role: ProductMediaRole;
    position: number;
    altText?: string;
  }>;

export type VariantMediaInput = MediaAssetInput &
  Readonly<{
    position: number;
    altText?: string;
  }>;

export type ProductVariantInput = Readonly<{
  id?: string;
  version?: number;
  name: string;
  sku: string;
  barcode?: string;
  priceInPaise: number;
  compareAtPricePaise?: number;
  costInPaise?: number;
  weightGrams?: number;
  lengthMm?: number;
  widthMm?: number;
  heightMm?: number;
  status: EditableVariantStatus;
  isDefault: boolean;
  position: number;
  colorId?: string;
  materialId?: string;
  optionValues?: Readonly<Record<string, string>>;
}>;

export type ProductInput = Readonly<{
  name: string;
  slug: string;
  baseSku: string;
  barcode?: string;
  shortDescription?: string;
  description?: string;
  story?: string;
  careInstructions?: string;
  status: EditableProductStatus;
  isFeatured: boolean;
  madeToOrder: boolean;
  customizable: boolean;
  scheduledAt?: Date;
  primaryCategoryId?: string;
  brandId?: string;
  categoryIds: readonly string[];
  collectionIds: readonly string[];
  materialIds: readonly string[];
  colorIds: readonly string[];
  tagIds: readonly string[];
  labelIds: readonly string[];
  weightGrams?: number;
  lengthMm?: number;
  widthMm?: number;
  heightMm?: number;
  seoTitle?: string;
  seoDescription?: string;
  seoKeywords: readonly string[];
  canonicalUrl?: string;
  robotsNoIndex: boolean;
  robotsNoFollow: boolean;
  media: readonly ProductMediaInput[];
  variants: readonly ProductVariantInput[];
  version?: number;
}>;

export type ProductActionState = Readonly<{
  status: "idle" | "error";
  message?: string;
  fieldErrors?: Readonly<Record<string, string>>;
}>;

export type ProductOption = Readonly<{
  id: string;
  name: string;
  subtitle?: string;
  swatch?: string;
}>;

export type ProductEditorOptions = Readonly<{
  categories: readonly ProductOption[];
  brands: readonly ProductOption[];
  collections: readonly ProductOption[];
  materials: readonly ProductOption[];
  colors: readonly ProductOption[];
  tags: readonly ProductOption[];
  labels: readonly ProductOption[];
}>;

export type ProductEditorData = Readonly<{
  id: string;
  name: string;
  slug: string;
  baseSku: string;
  barcode: string | null;
  shortDescription: string | null;
  description: string | null;
  story: string | null;
  careInstructions: string | null;
  status: ProductStatusValue;
  isFeatured: boolean;
  madeToOrder: boolean;
  customizable: boolean;
  publishedAt: Date | null;
  scheduledAt: Date | null;
  primaryCategoryId: string | null;
  brandId: string | null;
  categoryIds: readonly string[];
  collectionIds: readonly string[];
  materialIds: readonly string[];
  colorIds: readonly string[];
  tagIds: readonly string[];
  labelIds: readonly string[];
  weightGrams: number | null;
  lengthMm: number | null;
  widthMm: number | null;
  heightMm: number | null;
  seoTitle: string | null;
  seoDescription: string | null;
  seoKeywords: readonly string[];
  canonicalUrl: string | null;
  robotsNoIndex: boolean;
  robotsNoFollow: boolean;
  media: readonly ProductMediaInput[];
  variants: readonly (ProductVariantInput & {
    inventory?: Readonly<{ onHand: number; reserved: number; reorderPoint: number }>;
  })[];
  version: number;
  deletedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}>;

export type ProductListFilters = Readonly<{
  query?: string;
  status?: ProductStatusValue | "ALL";
  categoryId?: string;
  brandId?: string;
  stock?: "ALL" | "IN_STOCK" | "OUT_OF_STOCK";
  includeArchived?: boolean;
  sort?: "latest" | "oldest" | "created_newest" | "created_oldest" | "name_asc" | "name_desc";
  page?: number;
  pageSize?: number;
}>;

export type ProductListItem = Readonly<{
  id: string;
  name: string;
  slug: string;
  baseSku: string;
  status: ProductStatusValue;
  isFeatured: boolean;
  deletedAt: Date | null;
  primaryCategory: string | null;
  brandName: string | null;
  stockAvailable: number | null;
  trackedVariantCount: number;
  lowStockVariantCount: number;
  outOfStockVariantCount: number;
  coverUrl: string | null;
  variantCount: number;
  minimumPriceInPaise: number | null;
  maximumPriceInPaise: number | null;
  updatedAt: Date;
}>;

export type ProductListResult = Readonly<{
  items: readonly ProductListItem[];
  total: number;
  page: number;
  pageSize: number;
  pageCount: number;
}>;

export type ProductCounts = Readonly<{
  total: number;
  published: number;
  draft: number;
  scheduled: number;
  hidden: number;
  archived: number;
  featured: number;
}>;
