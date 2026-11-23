# Jewellery Visual Media Seed

This project keeps `prisma/seed.ts` deterministic for business/testing data and adds a separate visual enrichment seed.

## 1. Get a free Pexels API key

Create a key at https://www.pexels.com/api/ and add it to `.env`:

```env
PEXELS_API_KEY=your_key_here
VISUAL_SEED_IMAGES_PER_PRODUCT=4
```

## 2. Seed the normal demo data

```bash
npm run db:seed:demo
```

## 3. Enrich products, categories and collections

```bash
npm run db:seed:visual
```

The visual seed:

- searches Pexels using jewellery-specific queries;
- attaches 3-6 images to each `DEMO-*` product;
- uses COVER, HOVER and GALLERY product-media roles;
- links the same media to product variants;
- adds portrait category images and landscape category banners;
- adds collection images and campaign banners;
- sets product OG images;
- stores provider, photographer and source-page attribution metadata;
- falls back to deterministic Unsplash URLs if Pexels is unavailable.

It does not delete merchant-uploaded media. It only rebuilds links created by this visual seed.

## 4. Verify

```bash
npm run db:check:visual-media
```

Every seeded product should report at least one media row, normally four or more.

## Notes

External image hosts are allowed by both Next.js image configuration and the project CSP. When a Pexels API key is configured, the storefront footer includes a Pexels credit link. Real ImageKit/admin-uploaded media continues to take priority wherever it exists.
