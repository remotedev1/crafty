-- Milestone 6C: privacy-aware first-party storefront analytics and Web Vitals.
CREATE TYPE "AnalyticsEventType" AS ENUM (
  'PAGE_VIEW', 'PRODUCT_VIEW', 'SEARCH', 'WISHLIST_ADD', 'WISHLIST_REMOVE',
  'ENQUIRY_SUBMITTED', 'REVIEW_SUBMITTED'
);

CREATE TYPE "WebVitalName" AS ENUM ('CLS', 'FCP', 'INP', 'LCP', 'TTFB');
CREATE TYPE "WebVitalRating" AS ENUM ('GOOD', 'NEEDS_IMPROVEMENT', 'POOR');

CREATE TABLE "analytics_event" (
  "id" TEXT NOT NULL,
  "clientEventId" VARCHAR(80) NOT NULL,
  "type" "AnalyticsEventType" NOT NULL,
  "sessionId" VARCHAR(64) NOT NULL,
  "userId" TEXT,
  "productId" TEXT,
  "path" VARCHAR(500) NOT NULL,
  "referrerHost" VARCHAR(255),
  "utmSource" VARCHAR(120),
  "utmMedium" VARCHAR(120),
  "utmCampaign" VARCHAR(160),
  "searchQuery" VARCHAR(160),
  "resultCount" INTEGER,
  "metadata" JSONB,
  "occurredAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "analytics_event_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "analytics_event_clientEventId_key" UNIQUE ("clientEventId"),
  CONSTRAINT "analytics_event_userId_fkey" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT "analytics_event_productId_fkey" FOREIGN KEY ("productId") REFERENCES "product"("id") ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT "analytics_event_path_check" CHECK (char_length("path") BETWEEN 1 AND 500 AND left("path", 1) = '/'),
  CONSTRAINT "analytics_event_session_check" CHECK (char_length("sessionId") BETWEEN 8 AND 64),
  CONSTRAINT "analytics_event_result_count_check" CHECK ("resultCount" IS NULL OR "resultCount" >= 0)
);

CREATE TABLE "web_vital_metric" (
  "id" TEXT NOT NULL,
  "clientMetricId" VARCHAR(100) NOT NULL,
  "sessionId" VARCHAR(64) NOT NULL,
  "userId" TEXT,
  "name" "WebVitalName" NOT NULL,
  "value" DOUBLE PRECISION NOT NULL,
  "delta" DOUBLE PRECISION,
  "rating" "WebVitalRating" NOT NULL,
  "path" VARCHAR(500) NOT NULL,
  "navigationType" VARCHAR(40),
  "deviceType" VARCHAR(20),
  "occurredAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "web_vital_metric_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "web_vital_metric_clientMetricId_key" UNIQUE ("clientMetricId"),
  CONSTRAINT "web_vital_metric_userId_fkey" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT "web_vital_metric_value_check" CHECK ("value" >= 0 AND "value" < 1000000),
  CONSTRAINT "web_vital_metric_delta_check" CHECK ("delta" IS NULL OR ("delta" >= 0 AND "delta" < 1000000)),
  CONSTRAINT "web_vital_metric_path_check" CHECK (char_length("path") BETWEEN 1 AND 500 AND left("path", 1) = '/'),
  CONSTRAINT "web_vital_metric_session_check" CHECK (char_length("sessionId") BETWEEN 8 AND 64)
);

CREATE INDEX "analytics_event_type_occurred_idx" ON "analytics_event"("type", "occurredAt");
CREATE INDEX "analytics_event_session_occurred_idx" ON "analytics_event"("sessionId", "occurredAt");
CREATE INDEX "analytics_event_user_occurred_idx" ON "analytics_event"("userId", "occurredAt");
CREATE INDEX "analytics_event_product_type_occurred_idx" ON "analytics_event"("productId", "type", "occurredAt");
CREATE INDEX "analytics_event_utm_source_occurred_idx" ON "analytics_event"("utmSource", "occurredAt");
CREATE INDEX "analytics_event_search_occurred_idx" ON "analytics_event"("searchQuery", "occurredAt");
CREATE INDEX "web_vital_name_occurred_idx" ON "web_vital_metric"("name", "occurredAt");
CREATE INDEX "web_vital_rating_occurred_idx" ON "web_vital_metric"("rating", "occurredAt");
CREATE INDEX "web_vital_session_occurred_idx" ON "web_vital_metric"("sessionId", "occurredAt");
CREATE INDEX "web_vital_user_occurred_idx" ON "web_vital_metric"("userId", "occurredAt");
CREATE INDEX "web_vital_path_name_occurred_idx" ON "web_vital_metric"("path", "name", "occurredAt");
