"use client";

import { useEffect } from "react";

import { trackAnalyticsEvent } from "@/modules/analytics/client";

export function TrackSearch({
  query,
  resultCount,
}: Readonly<{ query: string; resultCount: number }>) {
  useEffect(() => {
    const normalized = query.trim();
    if (normalized) {
      trackAnalyticsEvent("SEARCH", { searchQuery: normalized, resultCount });
    }
  }, [query, resultCount]);
  return null;
}
