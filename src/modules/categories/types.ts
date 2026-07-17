import type { CategoryStatusValue, EditableCategoryStatus } from "@/modules/categories/constants";

export type MediaAssetInput = Readonly<{
  fileId: string;
  name: string;
  url: string;
  thumbnailUrl?: string;
  filePath: string;
  mimeType?: string;
  width?: number;
  height?: number;
  sizeBytes?: number;
}>;

export type CategoryInput = Readonly<{
  name: string;
  slug: string;
  description?: string;
  status: EditableCategoryStatus;
  isFeatured: boolean;
  parentId?: string;
  sortOrder?: number;
  image?: MediaAssetInput;
  imageAlt?: string;
  banner?: MediaAssetInput;
  bannerAlt?: string;
  seoTitle?: string;
  seoDescription?: string;
  version?: number;
}>;

export type CategoryActionState = Readonly<{
  status: "idle" | "error";
  message?: string;
  fieldErrors?: Readonly<Record<string, string>>;
}>;

export type CategoryOption = Readonly<{
  id: string;
  name: string;
  path: string;
  depth: number;
}>;

export type CategoryTreeNode = Readonly<{
  id: string;
  name: string;
  slug: string;
  path: string;
  description: string | null;
  status: CategoryStatusValue;
  isFeatured: boolean;
  sortOrder: number;
  depth: number;
  parentId: string | null;
  deletedAt: Date | null;
  archiveBatchId: string | null;
  version: number;
  imageUrl: string | null;
  imageAlt: string | null;
  childCount: number;
  children: readonly CategoryTreeNode[];
}>;

export type CategoryEditorData = Readonly<{
  id: string;
  name: string;
  slug: string;
  path: string;
  description: string | null;
  status: CategoryStatusValue;
  isFeatured: boolean;
  sortOrder: number;
  parentId: string | null;
  imageAlt: string | null;
  bannerAlt: string | null;
  seoTitle: string | null;
  seoDescription: string | null;
  version: number;
  image: MediaAssetInput | null;
  banner: MediaAssetInput | null;
}>;

export type CategoryListFilters = Readonly<{
  query?: string;
  status?: CategoryStatusValue | "ALL";
  includeArchived?: boolean;
}>;
