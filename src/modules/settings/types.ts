export type SettingsActionState = Readonly<{
  status: "idle" | "success" | "error";
  message?: string;
  fieldErrors?: Readonly<Record<string, string>>;
}>;

export type BusinessSettings = Readonly<{
  brandName: string;
  legalName: string | null;
  gstin: string | null;
  currencyCode: string;
  locale: string;
  timezone: string;
  contactEmail: string | null;
  supportEmail: string | null;
  contactPhone: string | null;
  whatsappNumber: string | null;
  streetAddress: string | null;
  locality: string | null;
  region: string | null;
  postalCode: string | null;
  countryCode: string;
  logoUrl: string | null;
  logoFileId: string | null;
  faviconUrl: string | null;
  faviconFileId: string | null;
  announcementText: string | null;
  instagramUrl: string | null;
  facebookUrl: string | null;
  version: number;
}>;

export type NotificationSettings = Readonly<{
  webhookEnabled: boolean;
  webhookUrl: string | null;
  hasWebhookSecret: boolean;
  lowStockEnabled: boolean;
  outOfStockEnabled: boolean;
  enquiryReceivedEnabled: boolean;
  reviewSubmittedEnabled: boolean;
  importCompletedEnabled: boolean;
  importFailedEnabled: boolean;
  saleCompletedEnabled: boolean;
  maintenanceChangedEnabled: boolean;
  version: number;
}>;

export type NotificationDelivery = Readonly<{
  id: string;
  eventType: string;
  status: string;
  destination: string | null;
  responseCode: number | null;
  errorMessage: string | null;
  createdAt: Date;
  attemptedAt: Date | null;
}>;

export type MaintenanceSettings = Readonly<{
  maintenanceEnabled: boolean;
  publicCatalogEnabled: boolean;
  title: string;
  message: string;
  startsAt: Date | null;
  endsAt: Date | null;
  showContactDetails: boolean;
  allowIndexing: boolean;
  version: number;
}>;

export type BusinessSettingsInput = Omit<BusinessSettings, "version"> & { version: number };
export type NotificationSettingsInput = Omit<
  NotificationSettings,
  "hasWebhookSecret" | "version"
> & {
  webhookSecret: string | null;
  preserveWebhookSecret: boolean;
  version: number;
};
export type MaintenanceSettingsInput = Omit<
  MaintenanceSettings,
  "startsAt" | "endsAt" | "version"
> & {
  startsAt: string | null;
  endsAt: string | null;
  version: number;
};
