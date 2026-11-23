import type { MediaAssetInput } from "@/modules/categories/types";
import type { EditableMasterDataStatus, MasterDataStatus } from "@/modules/master-data/constants";
import type { MasterDataKind } from "@/modules/master-data/definitions";

export type MasterDataInput = Readonly<{
  name: string;
  slug: string;
  description?: string;
  status: EditableMasterDataStatus;
  order: number;
  version?: number;
  isFeatured?: boolean;
  startsAt?: Date;
  endsAt?: Date;
  image?: MediaAssetInput;
  imageAlt?: string;
  banner?: MediaAssetInput;
  bannerAlt?: string;
  seoTitle?: string;
  seoDescription?: string;
  composition?: string;
  careInstructions?: string;
  hexCode?: string;
  secondaryHexCode?: string;
  displayColor?: string;
  badgeText?: string;
  backgroundColor?: string;
  textColor?: string;
  rules?: Readonly<Record<string, unknown>>;
  websiteUrl?: string;
}>;

export type MasterDataActionState = Readonly<{
  status: "idle" | "error";
  message?: string;
  fieldErrors?: Readonly<Record<string, string>>;
}>;

export type MasterDataRecord = Readonly<{
  id: string;
  kind: MasterDataKind;
  name: string;
  slug: string;
  description: string | null;
  status: MasterDataStatus;
  order: number;
  version: number;
  deletedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
  isFeatured?: boolean;
  startsAt?: Date | null;
  endsAt?: Date | null;
  imageUrl?: string | null;
  imageAlt?: string | null;
  bannerUrl?: string | null;
  bannerAlt?: string | null;
  seoTitle?: string | null;
  seoDescription?: string | null;
  composition?: string | null;
  careInstructions?: string | null;
  hexCode?: string | null;
  secondaryHexCode?: string | null;
  displayColor?: string | null;
  badgeText?: string | null;
  backgroundColor?: string | null;
  textColor?: string | null;
  rules?: Readonly<Record<string, unknown>> | null;
  websiteUrl?: string | null;
  image?: MediaAssetInput | null;
  banner?: MediaAssetInput | null;
}>;

export type MasterDataListFilters = Readonly<{
  query?: string;
  status?: MasterDataStatus | "ALL";
  includeArchived?: boolean;
  page?: number;
  pageSize?: number;
}>;

export type MasterDataListResult = Readonly<{
  items: readonly MasterDataRecord[];
  total: number;
  page: number;
  pageSize: number;
  pageCount: number;
}>;

export type MasterDataCounts = Readonly<{
  total: number;
  active: number;
  draft: number;
  hidden: number;
  archived: number;
}>;
