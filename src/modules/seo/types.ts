export type SeoSiteSettings = Readonly<{
  organizationName: string;
  legalName: string | null;
  organizationType: string;
  description: string | null;
  logoUrl: string | null;
  defaultSocialImageUrl: string | null;
  contactEmail: string | null;
  contactPhone: string | null;
  streetAddress: string | null;
  locality: string | null;
  region: string | null;
  postalCode: string | null;
  countryCode: string;
  socialProfiles: readonly string[];
  defaultTitle: string | null;
  defaultDescription: string | null;
  version: number;
}>;

export type SeoRedirect = Readonly<{
  id: string;
  sourcePath: string;
  destinationPath: string;
  statusCode: 307 | 308;
  preserveQuery: boolean;
  isActive: boolean;
  notes: string | null;
  hitCount: number;
  lastHitAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
  version: number;
}>;

export type SeoRedirectInput = Readonly<{
  sourcePath: string;
  destinationPath: string;
  statusCode: 307 | 308;
  preserveQuery: boolean;
  isActive: boolean;
  notes?: string;
  version?: number;
}>;

export type SeoSettingsInput = Omit<SeoSiteSettings, "version"> & Readonly<{ version?: number }>;

export type SeoActionState = Readonly<{
  status: "idle" | "success" | "error";
  message?: string;
  fieldErrors?: Readonly<Record<string, string>>;
}>;

export type SeoAuditSeverity = "critical" | "warning" | "notice";
export type SeoAuditIssue = Readonly<{
  code: string;
  severity: SeoAuditSeverity;
  title: string;
  description: string;
  count: number;
  href?: string;
}>;

export type SeoAuditReport = Readonly<{
  score: number;
  generatedAt: Date;
  totals: Readonly<{
    products: number;
    categories: number;
    collections: number;
    redirects: number;
  }>;
  issues: readonly SeoAuditIssue[];
}>;
