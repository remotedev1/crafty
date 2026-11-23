import "dotenv/config";

import { prisma } from "../src/lib/db";

const PEXELS_API = "https://api.pexels.com/v1/search";
const PEXELS_KEY = process.env.PEXELS_API_KEY?.trim();
const IMAGES_PER_PRODUCT = Math.min(
  6,
  Math.max(3, Number.parseInt(process.env.VISUAL_SEED_IMAGES_PER_PRODUCT ?? "4", 10) || 4),
);

type PexelsPhoto = {
  id: number;
  width: number;
  height: number;
  url: string;
  photographer: string;
  photographer_url: string;
  alt: string | null;
  src: {
    original: string;
    large2x: string;
    large: string;
    portrait: string;
    landscape: string;
    medium: string;
  };
};

type PexelsResponse = { photos: PexelsPhoto[] };

type Visual = {
  id: string;
  url: string;
  width: number;
  height: number;
  alt: string;
  photographer: string | null;
  photographerUrl: string | null;
  sourceUrl: string | null;
  provider: "pexels" | "unsplash-fallback";
};

const productQueries: Record<string, string> = {
  "Celestial Gold Ring": "luxury gold ring jewelry macro studio",
  "Solitaire Promise Ring": "silver solitaire ring jewelry close up",
  "Pearl Drop Earrings": "pearl drop earrings jewelry elegant",
  "Emerald Halo Earrings": "emerald earrings luxury jewelry",
  "Classic Gold Hoops": "gold hoop earrings fashion jewelry",
  "Layered Coin Necklace": "layered gold necklace jewelry fashion",
  "Minimal Bar Necklace": "minimal silver necklace jewelry",
  "Pearl Charm Bracelet": "pearl bracelet jewelry close up",
  "Evil Eye Bracelet": "evil eye bracelet jewelry",
  "Crystal Tennis Bracelet": "tennis bracelet crystal jewelry",
  "Temple Mangalsutra": "indian mangalsutra jewelry necklace",
  "Bridal Jewellery Set": "indian bridal jewelry set wedding",
};

const categoryQueries: Record<string, string> = {
  rings: "luxury rings jewelry editorial",
  earrings: "earrings jewelry fashion editorial",
  necklaces: "necklace jewelry fashion editorial",
  bracelets: "bracelet jewelry fashion editorial",
  mangalsutra: "indian mangalsutra jewelry editorial",
  "jewellery-sets": "indian bridal jewelry editorial",
};

const fallbackProductUrls = [
  "https://images.unsplash.com/photo-1605100804763-247f67b3557e?auto=format&fit=crop&w=1400&q=86",
  "https://images.unsplash.com/photo-1603561596112-db1d2d140b8c?auto=format&fit=crop&w=1400&q=86",
  "https://images.unsplash.com/photo-1535632066927-ab7c9ab60908?auto=format&fit=crop&w=1400&q=86",
  "https://images.unsplash.com/photo-1599643478518-a784e5dc4c8f?auto=format&fit=crop&w=1400&q=86",
  "https://images.unsplash.com/photo-1611591437281-460bfbe1220a?auto=format&fit=crop&w=1400&q=86",
  "https://images.unsplash.com/photo-1573408301185-9146fe634ad0?auto=format&fit=crop&w=1400&q=86",
];

const fallbackBannerUrls = [
  "https://images.unsplash.com/photo-1515562141207-7a88fb7ce338?auto=format&fit=crop&w=2200&q=86",
  "https://images.unsplash.com/photo-1617038260897-41a1f14a8ca0?auto=format&fit=crop&w=2200&q=86",
  "https://images.unsplash.com/photo-1611085583191-a3b181a88401?auto=format&fit=crop&w=2200&q=86",
];

function fallbackVisual(index: number, kind: "product" | "banner", alt: string): Visual {
  const list = kind === "banner" ? fallbackBannerUrls : fallbackProductUrls;
  return {
    id: `fallback-${kind}-${index}`,
    url: list[index % list.length]!,
    width: kind === "banner" ? 2200 : 1400,
    height: kind === "banner" ? 1200 : 1750,
    alt,
    photographer: null,
    photographerUrl: null,
    sourceUrl: null,
    provider: "unsplash-fallback",
  };
}

async function searchPexels(
  query: string,
  orientation: "portrait" | "landscape",
  perPage: number,
): Promise<Visual[]> {
  if (!PEXELS_KEY) return [];

  const url = new URL(PEXELS_API);
  url.searchParams.set("query", query);
  url.searchParams.set("orientation", orientation);
  url.searchParams.set("size", "large");
  url.searchParams.set("per_page", String(Math.min(15, perPage)));

  try {
    const response = await fetch(url, {
      headers: { Authorization: PEXELS_KEY },
      signal: AbortSignal.timeout(12_000),
    });
    if (!response.ok) {
      console.warn(`Pexels ${response.status} for ${query}; using fallbacks.`);
      return [];
    }
    const body = (await response.json()) as PexelsResponse;
    return body.photos.map((photo) => ({
      id: String(photo.id),
      url: orientation === "landscape" ? photo.src.landscape || photo.src.large2x : photo.src.portrait || photo.src.large2x,
      width: photo.width,
      height: photo.height,
      alt: photo.alt?.trim() || query,
      photographer: photo.photographer,
      photographerUrl: photo.photographer_url,
      sourceUrl: photo.url,
      provider: "pexels" as const,
    }));
  } catch (error) {
    console.warn(`Pexels request failed for ${query}; using fallbacks.`, error);
    return [];
  }
}

async function upsertExternalMedia(
  key: string,
  visual: Visual,
  alt: string,
  uploadedById: string | null,
) {
  const fileId = `visual-seed-${key}`;
  const safeName = key.replace(/[^a-z0-9-]+/gi, "-").toLowerCase();
  return prisma.mediaAsset.upsert({
    where: { fileId },
    update: {
      name: alt,
      url: visual.url,
      thumbnailUrl: visual.url,
      filePath: `/external/${visual.provider}/${safeName}.jpg`,
      mimeType: "image/jpeg",
      width: visual.width,
      height: visual.height,
      altText: alt,
      tags: ["demo", "visual-seed", visual.provider],
      customMetadata: {
        provider: visual.provider,
        sourceUrl: visual.sourceUrl,
        photographer: visual.photographer,
        photographerUrl: visual.photographerUrl,
        seededAt: new Date().toISOString(),
      },
      uploadedById,
    },
    create: {
      fileId,
      name: alt,
      url: visual.url,
      thumbnailUrl: visual.url,
      filePath: `/external/${visual.provider}/${safeName}.jpg`,
      mimeType: "image/jpeg",
      width: visual.width,
      height: visual.height,
      altText: alt,
      tags: ["demo", "visual-seed", visual.provider],
      customMetadata: {
        provider: visual.provider,
        sourceUrl: visual.sourceUrl,
        photographer: visual.photographer,
        photographerUrl: visual.photographerUrl,
        seededAt: new Date().toISOString(),
      },
      uploadedById,
    },
  });
}

async function seedProducts() {
  const products = await prisma.product.findMany({
    where: { baseSku: { startsWith: "DEMO-" }, deletedAt: null },
    select: {
      id: true,
      name: true,
      slug: true,
      baseSku: true,
      variants: {
        where: { deletedAt: null },
        select: { id: true },
        orderBy: [{ isDefault: "desc" }, { position: "asc" }],
      },
      createdById: true,
    },
    orderBy: { baseSku: "asc" },
  });

  for (const [productIndex, product] of products.entries()) {
    const query = productQueries[product.name] ?? `${product.name} jewelry editorial`;
    let visuals = await searchPexels(query, "portrait", IMAGES_PER_PRODUCT);
    if (visuals.length < 3) {
      visuals = Array.from({ length: IMAGES_PER_PRODUCT }, (_, index) =>
        fallbackVisual(productIndex + index, "product", product.name),
      );
    }

    // Rebuild only visual-seed links; do not touch merchant-uploaded media.
    const oldVisualAssets = await prisma.mediaAsset.findMany({
      where: { tags: { has: "visual-seed" } },
      select: { id: true },
    });
    const oldIds = oldVisualAssets.map((asset) => asset.id);
    if (oldIds.length) {
      await prisma.productMedia.deleteMany({ where: { productId: product.id, mediaAssetId: { in: oldIds } } });
      for (const variant of product.variants) {
        await prisma.productVariantMedia.deleteMany({ where: { variantId: variant.id, mediaAssetId: { in: oldIds } } });
      }
    }

    const linked: Awaited<ReturnType<typeof upsertExternalMedia>>[] = [];
    for (const [index, visual] of visuals.slice(0, IMAGES_PER_PRODUCT).entries()) {
      const asset = await upsertExternalMedia(
        `${product.baseSku.toLowerCase()}-${index + 1}`,
        visual,
        `${product.name}${index ? ` — view ${index + 1}` : ""}`,
        product.createdById,
      );
      linked.push(asset);
      const role = index === 0 ? "COVER" : index === 1 ? "HOVER" : "GALLERY";
      await prisma.productMedia.upsert({
        where: {
          productId_mediaAssetId_role: {
            productId: product.id,
            mediaAssetId: asset.id,
            role,
          },
        },
        update: { position: index, altText: asset.altText },
        create: {
          productId: product.id,
          mediaAssetId: asset.id,
          role,
          position: index,
          altText: asset.altText,
        },
      });
      for (const variant of product.variants) {
        await prisma.productVariantMedia.upsert({
          where: { variantId_mediaAssetId: { variantId: variant.id, mediaAssetId: asset.id } },
          update: { position: index, altText: asset.altText },
          create: { variantId: variant.id, mediaAssetId: asset.id, position: index, altText: asset.altText },
        });
      }
    }

    if (linked[0]) {
      await prisma.product.update({ where: { id: product.id }, data: { ogImageId: linked[0].id } });
    }
    console.log(`Product media: ${product.baseSku} ${product.name} -> ${linked.length} images`);
  }
}

async function seedCategories() {
  const categories = await prisma.category.findMany({
    where: { status: "ACTIVE", deletedAt: null },
    select: { id: true, name: true, slug: true, createdById: true },
    orderBy: [{ depth: "asc" }, { sortOrder: "asc" }, { name: "asc" }],
  });

  for (const [index, category] of categories.entries()) {
    const query = categoryQueries[category.slug] ?? `${category.name} jewelry editorial`;
    const portrait = (await searchPexels(query, "portrait", 1))[0] ?? fallbackVisual(index, "product", category.name);
    const landscape = (await searchPexels(query, "landscape", 1))[0] ?? fallbackVisual(index, "banner", `${category.name} banner`);
    const image = await upsertExternalMedia(`category-${category.slug}-image`, portrait, `${category.name} jewellery`, category.createdById);
    const banner = await upsertExternalMedia(`category-${category.slug}-banner`, landscape, `${category.name} collection banner`, category.createdById);
    await prisma.category.update({
      where: { id: category.id },
      data: {
        imageId: image.id,
        imageAlt: `${category.name} jewellery`,
        bannerId: banner.id,
        bannerAlt: `${category.name} collection`,
      },
    });
    console.log(`Category media: ${category.name}`);
  }
}

async function seedCollections() {
  const collections = await prisma.collection.findMany({
    where: { status: "ACTIVE", deletedAt: null },
    select: { id: true, name: true, slug: true, createdById: true },
    orderBy: [{ isFeatured: "desc" }, { sortOrder: "asc" }, { name: "asc" }],
  });

  for (const [index, collection] of collections.entries()) {
    const query = `${collection.name} luxury jewelry editorial campaign`;
    const portrait = (await searchPexels(query, "portrait", 1))[0] ?? fallbackVisual(index + 2, "product", collection.name);
    const landscape = (await searchPexels(query, "landscape", 1))[0] ?? fallbackVisual(index + 1, "banner", `${collection.name} campaign`);
    const image = await upsertExternalMedia(`collection-${collection.slug}-image`, portrait, collection.name, collection.createdById);
    const banner = await upsertExternalMedia(`collection-${collection.slug}-banner`, landscape, `${collection.name} campaign`, collection.createdById);
    await prisma.collection.update({
      where: { id: collection.id },
      data: {
        imageId: image.id,
        imageAlt: collection.name,
        bannerId: banner.id,
        bannerAlt: `${collection.name} campaign`,
        isFeatured: true,
      },
    });
    console.log(`Collection media: ${collection.name}`);
  }
}

async function verify() {
  const products = await prisma.product.findMany({
    where: { baseSku: { startsWith: "DEMO-" }, deletedAt: null },
    select: { baseSku: true, name: true, _count: { select: { media: true } } },
    orderBy: { baseSku: "asc" },
  });
  const missing = products.filter((product) => product._count.media === 0);
  console.table(products.map((product) => ({ sku: product.baseSku, product: product.name, media: product._count.media })));
  if (missing.length) throw new Error(`Visual seed failed: ${missing.length} demo product(s) have no media.`);
}

async function main() {
  console.log(PEXELS_KEY ? "Using Pexels API for visual seed." : "PEXELS_API_KEY not set; using deterministic Unsplash fallbacks.");
  await seedProducts();
  await seedCategories();
  await seedCollections();
  await verify();
  console.log("Visual media seed complete.");
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
