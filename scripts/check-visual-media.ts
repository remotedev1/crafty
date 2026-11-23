import "dotenv/config";
import { prisma } from "../src/lib/db";

async function main() {
  const products = await prisma.product.findMany({
    where: { baseSku: { startsWith: "DEMO-" }, deletedAt: null },
    select: {
      baseSku: true,
      name: true,
      media: {
        orderBy: [{ role: "asc" }, { position: "asc" }],
        select: { role: true, position: true, mediaAsset: { select: { url: true } } },
      },
    },
    orderBy: { baseSku: "asc" },
  });

  for (const product of products) {
    const status = product.media.length ? "OK" : "MISSING";
    console.log(`${status} | ${product.baseSku} | ${product.name} | media=${product.media.length}`);
    for (const media of product.media.slice(0, 4)) console.log(`  ${media.role}[${media.position}] ${media.mediaAsset.url}`);
  }
  if (products.some((product) => product.media.length === 0)) process.exitCode = 1;
}

main().finally(() => prisma.$disconnect());
