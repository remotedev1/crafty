"use client";

import {
  ANALYTICS_FIRST_TOUCH_KEY,
  ANALYTICS_SESSION_STORAGE_KEY,
  type AnalyticsEventTypeValue,
  type WebVitalNameValue,
  type WebVitalRatingValue,
} from "@/modules/analytics/constants";
import type { AnalyticsMetadata } from "@/modules/analytics/types";

type Attribution = Readonly<{
  referrer?: string;
  utmSource?: string;
  utmMedium?: string;
  utmCampaign?: string;
}>;


const blockedAnalyticsPrefixes = [
  "/admin",
  "/api",
  "/sign-in",
  "/sign-up",
  "/forgot-password",
  "/reset-password",
] as const;

function isStorefrontAnalyticsPath(pathname: string): boolean {
  return !blockedAnalyticsPrefixes.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`),
  );
}

function privacyOptOut(): boolean {
  const navigatorWithGpc = navigator as Navigator & { globalPrivacyControl?: boolean };
  return navigator.doNotTrack === "1" || navigatorWithGpc.globalPrivacyControl === true;
}

function browserId(): string {
  return typeof crypto.randomUUID === "function"
    ? crypto.randomUUID()
    : `${Date.now().toString(36)}_${Math.random().toString(36).slice(2)}`;
}

export function analyticsSessionId(): string | null {
  if (privacyOptOut()) return null;
  try {
    const existing = localStorage.getItem(ANALYTICS_SESSION_STORAGE_KEY);
    if (existing && /^[A-Za-z0-9_-]{8,64}$/.test(existing)) return existing;
    const next = browserId()
      .replace(/[^A-Za-z0-9_-]/g, "_")
      .slice(0, 64);
    localStorage.setItem(ANALYTICS_SESSION_STORAGE_KEY, next);
    return next;
  } catch {
    return browserId()
      .replace(/[^A-Za-z0-9_-]/g, "_")
      .slice(0, 64);
  }
}

function currentAttribution(): Attribution {
  try {
    const stored = sessionStorage.getItem(ANALYTICS_FIRST_TOUCH_KEY);
    if (stored) return JSON.parse(stored) as Attribution;
  } catch {
    // Ignore inaccessible or invalid browser storage.
  }
  const url = new URL(window.location.href);
  const utmSource = url.searchParams.get("utm_source")?.slice(0, 120);
  const utmMedium = url.searchParams.get("utm_medium")?.slice(0, 120);
  const utmCampaign = url.searchParams.get("utm_campaign")?.slice(0, 160);
  const attribution: Attribution = {
    ...(document.referrer ? { referrer: document.referrer } : {}),
    ...(utmSource ? { utmSource } : {}),
    ...(utmMedium ? { utmMedium } : {}),
    ...(utmCampaign ? { utmCampaign } : {}),
  };
  try {
    sessionStorage.setItem(ANALYTICS_FIRST_TOUCH_KEY, JSON.stringify(attribution));
  } catch {
    // Storage is optional; tracking still works without persisted attribution.
  }
  return attribution;
}

function transmit(url: string, payload: unknown): void {
  const body = JSON.stringify(payload);
  if (navigator.sendBeacon) {
    const sent = navigator.sendBeacon(url, new Blob([body], { type: "application/json" }));
    if (sent) return;
  }
  void fetch(url, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body,
    keepalive: true,
    credentials: "same-origin",
  }).catch(() => undefined);
}

export function trackAnalyticsEvent(
  type: AnalyticsEventTypeValue,
  input: Readonly<{
    productId?: string;
    searchQuery?: string;
    resultCount?: number;
    metadata?: AnalyticsMetadata;
  }> = {},
): void {
  if (typeof window === "undefined" || privacyOptOut()) return;
  if (!isStorefrontAnalyticsPath(window.location.pathname)) return;
  const sessionId = analyticsSessionId();
  if (!sessionId) return;
  const attribution = currentAttribution();
  transmit("/api/analytics/events", {
    clientEventId: browserId(),
    sessionId,
    type,
    path: window.location.pathname,
    ...attribution,
    ...input,
  });
}

export function trackWebVital(
  input: Readonly<{
    id: string;
    name: WebVitalNameValue;
    value: number;
    delta?: number;
    rating: WebVitalRatingValue;
    navigationType?: string;
  }>,
): void {
  if (typeof window === "undefined" || privacyOptOut()) return;
  if (!isStorefrontAnalyticsPath(window.location.pathname)) return;
  const sessionId = analyticsSessionId();
  if (!sessionId) return;
  transmit("/api/analytics/vitals", {
    clientMetricId: `${input.id}:${input.name}:${Math.round(input.value * 1000)}`.slice(0, 100),
    sessionId,
    name: input.name,
    value: input.value,
    ...(input.delta !== undefined ? { delta: input.delta } : {}),
    rating: input.rating,
    path: window.location.pathname,
    ...(input.navigationType ? { navigationType: input.navigationType } : {}),
  });
}
