"use client";

import { useEffect } from "react";

import { trackAnalyticsEvent } from "@/modules/analytics/client";

export function TrackProductView({ productId }: Readonly<{ productId: string }>) {
  useEffect(() => {
    trackAnalyticsEvent("PRODUCT_VIEW", { productId });
  }, [productId]);
  return null;
}
