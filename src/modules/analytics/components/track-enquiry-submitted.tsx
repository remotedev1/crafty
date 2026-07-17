"use client";

import { useEffect } from "react";

import { trackAnalyticsEvent } from "@/modules/analytics/client";

export function TrackEnquirySubmitted() {
  useEffect(() => {
    trackAnalyticsEvent("ENQUIRY_SUBMITTED");
  }, []);
  return null;
}
