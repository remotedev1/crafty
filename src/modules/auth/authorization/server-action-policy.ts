import { PERMISSIONS } from "@/modules/auth/permissions";

export const SERVER_ACTION_POLICY_REGISTRY = {
  "setup.complete": { kind: "SYSTEM_SETUP" },
  "account.sessions.revoke-one": { kind: "AUTHENTICATED" },

  "admin.roles.replace-permissions": { kind: "PERMISSION", permission: PERMISSIONS.rolesManage },
  "admin.users.change-status": { kind: "PERMISSION", permission: PERMISSIONS.usersManage },
  "admin.users.assign-role": { kind: "PERMISSION", permission: PERMISSIONS.rolesManage },
  "admin.users.remove-role": { kind: "PERMISSION", permission: PERMISSIONS.rolesManage },

  "categories.create": { kind: "PERMISSION", permission: PERMISSIONS.categoriesManage },
  "categories.update": { kind: "PERMISSION", permission: PERMISSIONS.categoriesManage },
  "categories.archive": { kind: "PERMISSION", permission: PERMISSIONS.categoriesManage },
  "categories.restore": { kind: "PERMISSION", permission: PERMISSIONS.categoriesManage },
  "categories.reorder": { kind: "PERMISSION", permission: PERMISSIONS.categoriesManage },

  "commerce.settings.update": { kind: "PERMISSION", permission: PERMISSIONS.settingsManage },
  "commerce.order.update-status": { kind: "PERMISSION", permission: PERMISSIONS.ordersManage },
  "commerce.order.cancel": { kind: "PERMISSION", permission: PERMISSIONS.ordersManage },
  "commerce.order.refund": { kind: "PERMISSION", permission: PERMISSIONS.ordersManage },

  "enquiries.submit": { kind: "PUBLIC" },
  "enquiries.update": { kind: "PERMISSION", permission: PERMISSIONS.enquiriesManage },

  "errors.update-status": { kind: "PERMISSION", permission: PERMISSIONS.errorsManage },
  "errors.purge": { kind: "PERMISSION", permission: PERMISSIONS.errorsPurge },

  "imports.commit": { kind: "PERMISSION", permission: PERMISSIONS.importsManage },
  "imports.cancel": { kind: "PERMISSION", permission: PERMISSIONS.importsManage },

  "inventory.record-movement": { kind: "PERMISSION", permission: PERMISSIONS.inventoryManage },
  "inventory.update-settings": { kind: "PERMISSION", permission: PERMISSIONS.inventoryManage },

  "master-data.create": { kind: "DYNAMIC_PERMISSION" },
  "master-data.update": { kind: "DYNAMIC_PERMISSION" },
  "master-data.archive": { kind: "DYNAMIC_PERMISSION" },
  "master-data.restore": { kind: "DYNAMIC_PERMISSION" },
  "master-data.reorder": { kind: "DYNAMIC_PERMISSION" },

  "products.create": { kind: "PERMISSION", permission: PERMISSIONS.productsManage },
  "products.update": { kind: "PERMISSION", permission: PERMISSIONS.productsManage },
  "products.archive": { kind: "PERMISSION", permission: PERMISSIONS.productsManage },
  "products.restore": { kind: "PERMISSION", permission: PERMISSIONS.productsManage },
  "products.variant-media.update": { kind: "PERMISSION", permission: PERMISSIONS.productsManage },

  "reviews.submit": { kind: "AUTHENTICATED_SOFT_FAILURE" },
  "reviews.withdraw": { kind: "AUTHENTICATED" },
  "reviews.moderate": { kind: "PERMISSION", permission: PERMISSIONS.reviewsManage },

  "sales.create": { kind: "PERMISSION", permission: PERMISSIONS.salesManage },
  "sales.reserve": { kind: "PERMISSION", permission: PERMISSIONS.salesManage },
  "sales.complete": { kind: "PERMISSION", permission: PERMISSIONS.salesManage },
  "sales.cancel": { kind: "PERMISSION", permission: PERMISSIONS.salesManage },
  "sales.return.create": { kind: "PERMISSION", permission: PERMISSIONS.salesManage },

  "seo.settings.save": { kind: "PERMISSION", permission: PERMISSIONS.seoManage },
  "seo.redirect.create": { kind: "PERMISSION", permission: PERMISSIONS.seoManage },
  "seo.redirect.update": { kind: "PERMISSION", permission: PERMISSIONS.seoManage },
  "seo.redirect.delete": { kind: "PERMISSION", permission: PERMISSIONS.seoManage },

  "settings.business.save": { kind: "PERMISSION", permission: PERMISSIONS.settingsManage },
  "settings.notifications.save": {
    kind: "PERMISSION",
    permission: PERMISSIONS.notificationsManage,
  },
  "settings.maintenance.save": { kind: "PERMISSION", permission: PERMISSIONS.maintenanceManage },
} as const;

/**
 * Every exported Server Action must appear here. The integrity test scans
 * `"use server"` files and fails closed when a new export is not classified.
 */
export const SERVER_ACTION_EXPORT_POLICY = {
  "src/app/setup/actions.ts#completeSetupAction": "setup.complete",

  "src/app/account/security/sessions/actions.ts#revokeAccountSession":
    "account.sessions.revoke-one",

  "src/app/admin/roles/actions.ts#replaceRolePermissionsAction": "admin.roles.replace-permissions",
  "src/app/admin/users/actions.ts#changeUserStatusAction": "admin.users.change-status",
  "src/app/admin/users/actions.ts#assignUserRoleAction": "admin.users.assign-role",
  "src/app/admin/users/actions.ts#removeUserRoleAction": "admin.users.remove-role",

  "src/modules/categories/actions.ts#createCategoryAction": "categories.create",
  "src/modules/categories/actions.ts#updateCategoryAction": "categories.update",
  "src/modules/categories/actions.ts#archiveCategoryAction": "categories.archive",
  "src/modules/categories/actions.ts#restoreCategoryAction": "categories.restore",
  "src/modules/categories/actions.ts#reorderCategoryAction": "categories.reorder",

  "src/modules/commerce/actions.ts#updateCommerceSettingsAction": "commerce.settings.update",
  "src/modules/commerce/actions.ts#updateOnlineOrderStatusAction": "commerce.order.update-status",
  "src/modules/commerce/actions.ts#cancelOnlineOrderAction": "commerce.order.cancel",
  "src/modules/commerce/actions.ts#refundOnlineOrderAction": "commerce.order.refund",

  "src/modules/enquiries/actions.ts#submitEnquiryAction": "enquiries.submit",
  "src/modules/enquiries/actions.ts#updateEnquiryAction": "enquiries.update",

  "src/modules/errors/actions.ts#updateErrorStatus": "errors.update-status",
  "src/modules/errors/actions.ts#purgeOldResolvedErrors": "errors.purge",

  "src/modules/imports/actions.ts#commitProductImportAction": "imports.commit",
  "src/modules/imports/actions.ts#cancelProductImportAction": "imports.cancel",

  "src/modules/inventory/actions.ts#recordInventoryMovementAction": "inventory.record-movement",
  "src/modules/inventory/actions.ts#updateInventorySettingsAction": "inventory.update-settings",

  "src/modules/master-data/actions.ts#createMasterDataAction": "master-data.create",
  "src/modules/master-data/actions.ts#updateMasterDataAction": "master-data.update",
  "src/modules/master-data/actions.ts#archiveMasterDataAction": "master-data.archive",
  "src/modules/master-data/actions.ts#restoreMasterDataAction": "master-data.restore",
  "src/modules/master-data/actions.ts#reorderMasterDataAction": "master-data.reorder",

  "src/modules/products/actions.ts#createProductAction": "products.create",
  "src/modules/products/actions.ts#updateProductAction": "products.update",
  "src/modules/products/actions.ts#archiveProductAction": "products.archive",
  "src/modules/products/actions.ts#restoreProductAction": "products.restore",
  "src/modules/products/actions.ts#updateVariantMediaAction": "products.variant-media.update",

  "src/modules/reviews/actions.ts#submitReviewAction": "reviews.submit",
  "src/modules/reviews/actions.ts#withdrawReviewAction": "reviews.withdraw",
  "src/modules/reviews/actions.ts#moderateReviewAction": "reviews.moderate",

  "src/modules/sales/actions.ts#createSaleAction": "sales.create",
  "src/modules/sales/actions.ts#reserveSaleAction": "sales.reserve",
  "src/modules/sales/actions.ts#completeSaleAction": "sales.complete",
  "src/modules/sales/actions.ts#cancelSaleAction": "sales.cancel",
  "src/modules/sales/actions.ts#createSaleReturnAction": "sales.return.create",

  "src/modules/seo/actions.ts#saveSeoSettingsAction": "seo.settings.save",
  "src/modules/seo/actions.ts#createSeoRedirectAction": "seo.redirect.create",
  "src/modules/seo/actions.ts#updateSeoRedirectAction": "seo.redirect.update",
  "src/modules/seo/actions.ts#deleteSeoRedirectAction": "seo.redirect.delete",

  "src/modules/settings/actions.ts#saveBusinessSettingsAction": "settings.business.save",
  "src/modules/settings/actions.ts#saveNotificationSettingsAction": "settings.notifications.save",
  "src/modules/settings/actions.ts#saveMaintenanceSettingsAction": "settings.maintenance.save",
} as const satisfies Record<string, keyof typeof SERVER_ACTION_POLICY_REGISTRY>;
