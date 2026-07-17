import type {
  AnalyticsEventTypeValue,
  WebVitalNameValue,
  WebVitalRatingValue,
} from "@/modules/analytics/constants";

export type AnalyticsMetadata = Readonly<Record<string, string | number | boolean>>;

export type AnalyticsEventInput = Readonly<{
  clientEventId: string;
  type: AnalyticsEventTypeValue;
  sessionId: string;
  path: string;
  productId?: string;
  referrer?: string;
  utmSource?: string;
  utmMedium?: string;
  utmCampaign?: string;
  searchQuery?: string;
  resultCount?: number;
  metadata?: AnalyticsMetadata;
}>;

export type WebVitalInput = Readonly<{
  clientMetricId: string;
  sessionId: string;
  name: WebVitalNameValue;
  value: number;
  delta?: number;
  rating: WebVitalRatingValue;
  path: string;
  navigationType?: string;
}>;

export type AnalyticsSummary = Readonly<{
  from: string;
  to: string;
  previousFrom: string;
  previousTo: string;
  pageViews: number;
  sessions: number;
  productViews: number;
  searches: number;
  wishlistAdds: number;
  enquiries: number;
  completedSales: number;
  netRevenueInPaise: number;
  previousPageViews: number;
  previousSessions: number;
  previousProductViews: number;
  previousEnquiries: number;
  previousCompletedSales: number;
  previousNetRevenueInPaise: number;
  daily: readonly Readonly<{
    date: string;
    pageViews: number;
    sessions: number;
    productViews: number;
    wishlistAdds: number;
    enquiries: number;
  }>[];
  topProducts: readonly Readonly<{
    productId: string;
    productName: string;
    slug: string;
    views: number;
    wishlistAdds: number;
    enquiries: number;
  }>[];
  searchesList: readonly Readonly<{
    query: string;
    searches: number;
    averageResults: number;
    zeroResultSearches: number;
  }>[];
  sources: readonly Readonly<{
    source: string;
    sessions: number;
    pageViews: number;
  }>[];
  vitals: readonly Readonly<{
    name: WebVitalNameValue;
    samples: number;
    p75: number;
    goodPercent: number;
    needsImprovementPercent: number;
    poorPercent: number;
  }>[];
}>;

export type InventoryAgingReport = Readonly<{
  generatedAt: Date;
  totalUnits: number;
  totalValueInPaise: number;
  noMovementUnits: number;
  buckets: readonly Readonly<{
    key: string;
    label: string;
    units: number;
    valueInPaise: number;
    variants: number;
  }>[];
  items: readonly Readonly<{
    variantId: string;
    productName: string;
    variantName: string;
    sku: string;
    onHand: number;
    reserved: number;
    available: number;
    costInPaise: number;
    valueInPaise: number;
    lastMovementAt: Date | null;
    ageDays: number | null;
    bucket: string;
  }>[];
}>;
