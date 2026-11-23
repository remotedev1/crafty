import type { MetadataRoute } from "next";

import { siteConfig } from "@/config/site";
import { listSitemapEntries } from "@/modules/seo/repository";

export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const now = new Date();
  const staticEntries: MetadataRoute.Sitemap = [
    { url: siteConfig.url, lastModified: now, changeFrequency: "weekly", priority: 1 },
    { url: `${siteConfig.url}/shop`, lastModified: now, changeFrequency: "daily", priority: 0.9 },
    {
      url: `${siteConfig.url}/brands`,
      lastModified: now,
      changeFrequency: "monthly",
      priority: 0.7,
    },
    {
      url: `${siteConfig.url}/enquiries/new`,
      lastModified: now,
      changeFrequency: "monthly",
      priority: 0.4,
    },
  ];
  try {
    const entries = await listSitemapEntries();
    return [
      ...staticEntries,
      ...entries.map((entry) => ({
        url: new URL(entry.url, siteConfig.url).toString(),
        lastModified: entry.updatedAt,
        changeFrequency: entry.kind === "product" ? ("weekly" as const) : ("monthly" as const),
        priority: entry.kind === "product" ? 0.8 : 0.7,
      })),
    ];
  } catch (error) {
    console.error("Unable to generate database sitemap entries", error);
    return staticEntries;
  }
}
