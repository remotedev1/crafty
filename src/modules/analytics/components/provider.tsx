"use client";

import { useEffect } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { useReportWebVitals } from "next/web-vitals";

import { trackAnalyticsEvent, trackWebVital } from "@/modules/analytics/client";
import { WEB_VITAL_NAMES, type WebVitalNameValue } from "@/modules/analytics/constants";

function reportMetric(metric: Parameters<Parameters<typeof useReportWebVitals>[0]>[0]) {
  if (!WEB_VITAL_NAMES.includes(metric.name as WebVitalNameValue)) return;
  const normalizedRating = metric.rating.replaceAll("-", "_").toUpperCase();
  if (!["GOOD", "NEEDS_IMPROVEMENT", "POOR"].includes(normalizedRating)) return;
  trackWebVital({
    id: metric.id,
    name: metric.name as WebVitalNameValue,
    value: metric.value,
    delta: metric.delta,
    rating: normalizedRating as "GOOD" | "NEEDS_IMPROVEMENT" | "POOR",
    navigationType: metric.navigationType,
  });
}

export function AnalyticsProvider() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const searchKey = searchParams.toString();
  useReportWebVitals(reportMetric);

  useEffect(() => {
    trackAnalyticsEvent("PAGE_VIEW");
  }, [pathname, searchKey]);

  return null;
}
