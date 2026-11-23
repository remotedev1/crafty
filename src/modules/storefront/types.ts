export type StorefrontMedia = Readonly<{
  url: string;
  alt: string;
  width: number | null;
  height: number | null;
  role?: string;
}>;

export type StorefrontLabel = Readonly<{
  text: string;
  backgroundColor: string;
  textColor: string;
}>;

export type StorefrontColor = Readonly<{
  name: string;
  hexCode: string;
}>;

export type StorefrontBrandSummary = Readonly<{
  name: string;
  slug: string;
}>;

export type StorefrontVariant = Readonly<{
  id: string;
  name: string;
  sku: string;
  priceInPaise: number;
  compareAtPricePaise: number | null;
  color: StorefrontColor | null;
  material: string | null;
  optionValues: Readonly<Record<string, string>>;
  onHand: number;
  reserved: number;
  available: number;
  media: readonly StorefrontMedia[];
}>;

export type StorefrontProductCard = Readonly<{
  pricesVisible?: boolean;
  id: string;
  name: string;
  slug: string;
  shortDescription: string | null;
  cover: StorefrontMedia | null;
  hover: StorefrontMedia | null;
  minimumPriceInPaise: number;
  maximumPriceInPaise: number;
  compareAtPriceInPaise: number | null;
  isFeatured: boolean;
  madeToOrder: boolean;
  customizable: boolean;
  isAvailable: boolean;
  labels: readonly StorefrontLabel[];
  colors: readonly StorefrontColor[];
  categoryName: string | null;
  brand?: StorefrontBrandSummary | null;
}>;

export type StorefrontProduct = StorefrontProductCard &
  Readonly<{
    baseSku: string;
    barcode: string | null;
    description: string | null;
    story: string | null;
    careInstructions: string | null;
    weightGrams: number | null;
    lengthMm: number | null;
    widthMm: number | null;
    heightMm: number | null;
    publishedAt: Date | null;
    canonicalUrl: string | null;
    robotsNoIndex: boolean;
    robotsNoFollow: boolean;
    seoTitle: string | null;
    seoDescription: string | null;
    seoKeywords: readonly string[];
    primaryCategoryPath: string | null;
    media: readonly StorefrontMedia[];
    variants: readonly StorefrontVariant[];
    materials: readonly string[];
    tags: readonly string[];
    collections: readonly Readonly<{ name: string; slug: string }>[];
  }>;

export type StorefrontCategory = Readonly<{
  id: string;
  name: string;
  slug: string;
  path: string;
  description: string | null;
  parentId: string | null;
  depth: number;
  image: StorefrontMedia | null;
  banner: StorefrontMedia | null;
  seoTitle: string | null;
  seoDescription: string | null;
}>;

export type StorefrontCategoryNode = StorefrontCategory &
  Readonly<{ children: readonly StorefrontCategoryNode[] }>;

export type StorefrontCollection = Readonly<{
  id: string;
  name: string;
  slug: string;
  description: string | null;
  image: StorefrontMedia | null;
  banner: StorefrontMedia | null;
  seoTitle: string | null;
  seoDescription: string | null;
}>;

export type StorefrontBrand = Readonly<{
  id: string;
  name: string;
  slug: string;
  description: string | null;
  websiteUrl: string | null;
}>;

export type StorefrontFilterOption = Readonly<{
  value: string;
  label: string;
  subtitle?: string;
  swatch?: string;
}>;

export type StorefrontFilters = Readonly<{
  categories: readonly StorefrontFilterOption[];
  collections: readonly StorefrontFilterOption[];
  materials: readonly StorefrontFilterOption[];
  colors: readonly StorefrontFilterOption[];
}>;

export type StorefrontProductQuery = Readonly<{
  query?: string;
  categoryPath?: string;
  collectionSlug?: string;
  materialSlug?: string;
  colorSlug?: string;
  brandId?: string;
  availability?: "in-stock" | "made-to-order";
  minimumPriceInPaise?: number;
  maximumPriceInPaise?: number;
  sort?: "newest" | "oldest" | "name" | "featured";
  page?: number;
  pageSize?: number;
}>;

export type StorefrontProductList = Readonly<{
  items: readonly StorefrontProductCard[];
  total: number;
  page: number;
  pageSize: number;
  pageCount: number;
}>;

export type StorefrontHomeData = Readonly<{
  navigation: readonly StorefrontCategoryNode[];
  featuredCategories: readonly StorefrontCategory[];
  featuredCollections: readonly StorefrontCollection[];
  newArrivals: readonly StorefrontProductCard[];
  featuredProducts: readonly StorefrontProductCard[];
}>;
