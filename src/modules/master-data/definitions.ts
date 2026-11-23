import { PERMISSIONS, type PermissionKey } from "@/modules/auth/permissions";

export const MASTER_DATA_KINDS = [
  "collection",
  "material",
  "color",
  "tag",
  "label",
  "brand",
] as const;
export type MasterDataKind = (typeof MASTER_DATA_KINDS)[number];

export type MasterDataDefinition = Readonly<{
  kind: MasterDataKind;
  singular: string;
  plural: string;
  route: string;
  publicRoute: string;
  description: string;
  readPermission: PermissionKey;
  managePermission: PermissionKey;
  defaultStatus: "DRAFT" | "ACTIVE" | "HIDDEN";
  supportsMedia: boolean;
  supportsSeo: boolean;
  orderLabel: string;
}>;

export const masterDataDefinitions: Readonly<Record<MasterDataKind, MasterDataDefinition>> = {
  collection: {
    kind: "collection",
    singular: "Collection",
    plural: "Collections",
    route: "/admin/collections",
    publicRoute: "/collections",
    description: "Curate seasonal, featured, wedding, handmade, and promotional product groups.",
    readPermission: PERMISSIONS.collectionsRead,
    managePermission: PERMISSIONS.collectionsManage,
    defaultStatus: "DRAFT",
    supportsMedia: true,
    supportsSeo: true,
    orderLabel: "Display order",
  },
  material: {
    kind: "material",
    singular: "Material",
    plural: "Materials",
    route: "/admin/materials",
    publicRoute: "/materials",
    description: "Maintain reusable materials, composition details, and jewellery care guidance.",
    readPermission: PERMISSIONS.materialsRead,
    managePermission: PERMISSIONS.materialsManage,
    defaultStatus: "ACTIVE",
    supportsMedia: false,
    supportsSeo: false,
    orderLabel: "Display order",
  },
  color: {
    kind: "color",
    singular: "Colour",
    plural: "Colours",
    route: "/admin/colors",
    publicRoute: "/colors",
    description: "Create consistent colour swatches for product variants and storefront filters.",
    readPermission: PERMISSIONS.colorsRead,
    managePermission: PERMISSIONS.colorsManage,
    defaultStatus: "ACTIVE",
    supportsMedia: false,
    supportsSeo: false,
    orderLabel: "Display order",
  },
  tag: {
    kind: "tag",
    singular: "Tag",
    plural: "Tags",
    route: "/admin/tags",
    publicRoute: "/tags",
    description: "Organize searchable product concepts without changing the category hierarchy.",
    readPermission: PERMISSIONS.tagsRead,
    managePermission: PERMISSIONS.tagsManage,
    defaultStatus: "ACTIVE",
    supportsMedia: false,
    supportsSeo: false,
    orderLabel: "Display order",
  },
  label: {
    kind: "label",
    singular: "Product label",
    plural: "Product labels",
    route: "/admin/labels",
    publicRoute: "/labels",
    description: "Define reusable storefront badges such as New, Limited, Featured, and Handmade.",
    readPermission: PERMISSIONS.labelsRead,
    managePermission: PERMISSIONS.labelsManage,
    defaultStatus: "ACTIVE",
    supportsMedia: false,
    supportsSeo: false,
    orderLabel: "Priority",
  },
  brand: {
    kind: "brand",
    singular: "Brand",
    plural: "Brands",
    route: "/admin/brands",
    publicRoute: "/brands",
    description: "Manage product brands and connect them to products in the catalog.",
    readPermission: PERMISSIONS.catalogRead,
    managePermission: PERMISSIONS.catalogManage,
    defaultStatus: "DRAFT",
    supportsMedia: false,
    supportsSeo: false,
    orderLabel: "Display order",
  },
};

export function getMasterDataDefinition(kind: MasterDataKind): MasterDataDefinition {
  return masterDataDefinitions[kind];
}
