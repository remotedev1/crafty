import "dotenv/config";

import { auth } from "../src/lib/auth";
import { prisma } from "../src/lib/db";
import { permissionDefinitions, roleDefinitions, ROLE_KEYS } from "../src/modules/auth/permissions";

async function seedAuthorization() {
  for (const [key, name] of permissionDefinitions) {
    await prisma.permission.upsert({
      where: { key },
      update: { name },
      create: { key, name },
    });
  }

  for (const roleDefinition of roleDefinitions) {
    const role = await prisma.role.upsert({
      where: { key: roleDefinition.key },
      update: {
        name: roleDefinition.name,
        description: roleDefinition.description,
      },
      create: {
        key: roleDefinition.key,
        name: roleDefinition.name,
        description: roleDefinition.description,
        isSystem: true,
      },
    });

    const permissions = await prisma.permission.findMany({
      where: { key: { in: [...roleDefinition.permissions] } },
      select: { id: true },
    });

    await prisma.rolePermission.deleteMany({ where: { roleId: role.id } });

    if (permissions.length) {
      await prisma.rolePermission.createMany({
        data: permissions.map((permission) => ({
          roleId: role.id,
          permissionId: permission.id,
        })),
        skipDuplicates: true,
      });
    }
  }
}

async function seedSeoSettings() {
  await prisma.$executeRawUnsafe(`
    INSERT INTO "seo_site_settings" (
      "id", "organizationName", "organizationType", "description", "countryCode",
      "createdAt", "updatedAt", "version"
    ) VALUES (
      'default', 'Crafty', 'OnlineStore',
      'Handmade jewellery catalogue, wishlists, custom requests, inventory, and sales.',
      'IN', NOW(), NOW(), 1
    )
    ON CONFLICT ("id") DO NOTHING
  `);
}

async function seedOperationalSettings() {
  await prisma.$executeRawUnsafe(`
    INSERT INTO "business_settings" ("id", "brandName", "currencyCode", "locale", "timezone", "countryCode", "createdAt", "updatedAt", "version")
    VALUES ('default', 'Crafty', 'INR', 'en-IN', 'Asia/Kolkata', 'IN', NOW(), NOW(), 1)
    ON CONFLICT ("id") DO NOTHING
  `);
  await prisma.$executeRawUnsafe(`
    INSERT INTO "notification_settings" ("id", "createdAt", "updatedAt", "version")
    VALUES ('default', NOW(), NOW(), 1)
    ON CONFLICT ("id") DO NOTHING
  `);
  await prisma.$executeRawUnsafe(`
    INSERT INTO "commerce_settings" ("id", "createdAt", "updatedAt", "version")
    VALUES ('default', NOW(), NOW(), 1)
    ON CONFLICT ("id") DO NOTHING
  `);
  await prisma.$executeRawUnsafe(`
    INSERT INTO "maintenance_settings" ("id", "createdAt", "updatedAt", "version")
    VALUES ('default', NOW(), NOW(), 1)
    ON CONFLICT ("id") DO NOTHING
  `);
}

async function seedSuperAdmin() {
  const email = process.env.BOOTSTRAP_ADMIN_EMAIL?.trim().toLowerCase();
  const password = process.env.BOOTSTRAP_ADMIN_PASSWORD;
  const name = process.env.BOOTSTRAP_ADMIN_NAME?.trim() || "Crafty Administrator";

  if (!email || !password) {
    console.info("Skipping bootstrap admin: BOOTSTRAP_ADMIN_EMAIL or password is missing.");
    return;
  }

  let user = await prisma.user.findUnique({ where: { email } });

  if (!user) {
    const result = await auth.api.signUpEmail({
      body: { name, email, password, callbackURL: "/account" },
    });
    user = await prisma.user.findUnique({ where: { id: result.user.id } });
  }

  if (!user) {
    throw new Error("Unable to create the bootstrap administrator.");
  }

  const role = await prisma.role.findUniqueOrThrow({ where: { key: ROLE_KEYS.superAdmin } });

  await prisma.$transaction([
    prisma.user.update({
      where: { id: user.id },
      data: { emailVerified: true, status: "ACTIVE" },
    }),
    prisma.userRole.deleteMany({ where: { userId: user.id } }),
    prisma.userRole.create({
      data: { userId: user.id, roleId: role.id, assignedBy: "bootstrap-seed" },
    }),
    prisma.auditLog.create({
      data: {
        action: "ROLE_ASSIGNED",
        entity: "user",
        entityId: user.id,
        userId: user.id,
        metadata: { role: ROLE_KEYS.superAdmin, source: "bootstrap-seed" },
      },
    }),
  ]);

  console.info(`Bootstrap administrator ready: ${email}`);
}

async function seedDemoCatalogue() {
  const actor = await prisma.user.findFirst({ orderBy: { createdAt: "asc" } });
  const actorId = actor?.id ?? null;

  const categoryDefs = [
    ["Earrings", "earrings"],
    ["Necklaces", "necklaces"],
    ["Bracelets", "bracelets"],
    ["Rings", "rings"],
    ["Anklets", "anklets"],
    ["Hair Accessories", "hair-accessories"],
    ["Brooches", "brooches"],
    ["Keychains", "keychains"],
    ["Mangalsutra", "mangalsutra"],
    ["Kids Jewellery", "kids-jewellery"],
    ["Jewellery Sets", "jewellery-sets"],
  ] as const;
  const categories = new Map<string, string>();
  for (const [name, slug] of categoryDefs) {
    const c = await prisma.category.upsert({
      where: { path: `/${slug}` },
      update: { name, status: "ACTIVE", deletedAt: null, updatedById: actorId },
      create: {
        name,
        slug,
        path: `/${slug}`,
        status: "ACTIVE",
        depth: 0,
        isFeatured: true,
        createdById: actorId,
        updatedById: actorId,
      },
    });
    categories.set(slug, c.id);
  }

  const master = {
    materials: [
      ["Sterling Silver", "sterling-silver"],
      ["Gold Plated Brass", "gold-plated-brass"],
      ["Stainless Steel", "stainless-steel"],
      ["Resin", "resin"],
      ["Freshwater Pearl", "freshwater-pearl"],
      ["Glass Beads", "glass-beads"],
      ["Terracotta", "terracotta"],
      ["Cubic Zirconia", "cubic-zirconia"],
    ],
    colors: [
      ["Gold", "gold", "#D4AF37"],
      ["Silver", "silver", "#C0C0C0"],
      ["Rose Gold", "rose-gold", "#B76E79"],
      ["Black", "black", "#111111"],
      ["White", "white", "#FFFFFF"],
      ["Pink", "pink", "#F4A6B8"],
      ["Blue", "blue", "#3B82F6"],
      ["Green", "green", "#22C55E"],
      ["Purple", "purple", "#8B5CF6"],
      ["Multicolor", "multicolor", "#FF7A59"],
    ],
    collections: [
      ["Everyday Essentials", "everyday-essentials"],
      ["Wedding Edit", "wedding-edit"],
      ["Festival Edit", "festival-edit"],
      ["Summer Edit", "summer-edit"],
      ["Timeless Classics", "timeless-classics"],
    ],
    tags: [
      ["Handmade", "handmade"],
      ["Giftable", "giftable"],
      ["Minimal", "minimal"],
      ["Ethnic", "ethnic"],
      ["Floral", "floral"],
      ["Party", "party"],
      ["Boho", "boho"],
      ["Bestseller", "bestseller"],
    ],
  } as const;
  const materialIds = new Map<string, string>(),
    colorIds = new Map<string, string>(),
    collectionIds = new Map<string, string>(),
    tagIds = new Map<string, string>();
  for (const [name, slug] of master.materials) {
    const x = await prisma.material.upsert({
      where: { slug },
      update: { name, status: "ACTIVE", deletedAt: null },
      create: { name, slug, status: "ACTIVE", createdById: actorId, updatedById: actorId },
    });
    materialIds.set(slug, x.id);
  }
  for (const [name, slug, hexCode] of master.colors) {
    const x = await prisma.color.upsert({
      where: { slug },
      update: { name, hexCode, status: "ACTIVE", deletedAt: null },
      create: { name, slug, hexCode, status: "ACTIVE", createdById: actorId, updatedById: actorId },
    });
    colorIds.set(slug, x.id);
  }
  for (const [name, slug] of master.collections) {
    const x = await prisma.collection.upsert({
      where: { slug },
      update: { name, status: "ACTIVE", deletedAt: null },
      create: {
        name,
        slug,
        status: "ACTIVE",
        isFeatured: true,
        createdById: actorId,
        updatedById: actorId,
      },
    });
    collectionIds.set(slug, x.id);
  }
  for (const [name, slug] of master.tags) {
    const x = await prisma.tag.upsert({
      where: { slug },
      update: { name, status: "ACTIVE", deletedAt: null },
      create: { name, slug, status: "ACTIVE", createdById: actorId, updatedById: actorId },
    });
    tagIds.set(slug, x.id);
  }
  const label = await prisma.productLabel.upsert({
    where: { slug: "demo-bestseller" },
    update: { status: "ACTIVE" },
    create: {
      name: "Demo Bestseller",
      slug: "demo-bestseller",
      badgeText: "Bestseller",
      backgroundColor: "#111827",
      textColor: "#FFFFFF",
      status: "ACTIVE",
      priority: 10,
      createdById: actorId,
      updatedById: actorId,
    },
  });

  const names = [
    "Daisy Stud Earrings",
    "Rose Quartz Drops",
    "Pearl Hoop Earrings",
    "Terracotta Jhumkas",
    "Moon Ear Climbers",
    "Rainbow Tassel Earrings",
    "Minimal Bar Necklace",
    "Amethyst Pendant",
    "Layered Coin Necklace",
    "Floral Choker",
    "Turquoise Statement Necklace",
    "Black Onyx Necklace",
    "Charm Link Bracelet",
    "Lava Stone Bracelet",
    "Macrame Shell Bracelet",
    "Silver Cuff Bracelet",
    "Evil Eye Bracelet",
    "Crystal Tennis Bracelet",
    "Leaf Ring",
    "Rose Gold Stack Rings",
    "Moonstone Ring",
    "Oxidized Cocktail Ring",
    "Minimal Signet Ring",
    "Confetti Resin Ring",
    "Silver Bell Anklet",
    "Blue Bead Anklet",
    "Gold Layered Anklet",
    "Shell Pearl Anklet",
    "Velvet Pearl Hairband",
    "Floral Resin Hair Clips",
    "Gold Leaf Hair Pin",
    "Crystal Butterfly Barrette",
    "Boho Scrunchie",
    "Peacock Brooch",
    "Geometric Lapel Pin",
    "Pearl Saree Pin",
    "Bee Enamel Brooch",
    "Initial Keychain",
    "Resin Flower Keychain",
    "Leather Tassel Keychain",
    "Evil Eye Bag Charm",
    "Classic Pearl Mangalsutra",
    "Minimal Mangalsutra",
    "Temple Pendant Mangalsutra",
    "Kids Unicorn Pendant",
    "Kids Star Bracelet",
    "Tiny Heart Studs",
    "Bridal Kundan Set",
    "Pearl Necklace Set",
    "Oxidized Boho Set",
  ];
  const cats = [
    "earrings",
    "earrings",
    "earrings",
    "earrings",
    "earrings",
    "earrings",
    "necklaces",
    "necklaces",
    "necklaces",
    "necklaces",
    "necklaces",
    "necklaces",
    "bracelets",
    "bracelets",
    "bracelets",
    "bracelets",
    "bracelets",
    "bracelets",
    "rings",
    "rings",
    "rings",
    "rings",
    "rings",
    "rings",
    "anklets",
    "anklets",
    "anklets",
    "anklets",
    "hair-accessories",
    "hair-accessories",
    "hair-accessories",
    "hair-accessories",
    "hair-accessories",
    "brooches",
    "brooches",
    "brooches",
    "brooches",
    "keychains",
    "keychains",
    "keychains",
    "keychains",
    "mangalsutra",
    "mangalsutra",
    "mangalsutra",
    "kids-jewellery",
    "kids-jewellery",
    "kids-jewellery",
    "jewellery-sets",
    "jewellery-sets",
    "jewellery-sets",
  ];
  const mats = [...materialIds.keys()],
    cols = [...colorIds.keys()],
    colls = [...collectionIds.keys()],
    tags = [...tagIds.keys()];
  for (let i = 0; i < names.length; i++) {
    const name = names[i],
      slug = name
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, "");
    const baseSku = `CRF-${String(i + 1).padStart(4, "0")}`,
      materialSlug = mats[i % mats.length],
      colorSlug = cols[i % cols.length];
    const categoryId = categories.get(cats[i])!;
    const product = await prisma.product.upsert({
      where: { baseSku },
      update: {
        name,
        slug,
        status: "PUBLISHED",
        publishedAt: new Date(),
        primaryCategoryId: categoryId,
        deletedAt: null,
      },
      create: {
        name,
        slug,
        baseSku,
        barcode: `890900${String(i + 1).padStart(7, "0")}`,
        shortDescription: `Handcrafted ${name.toLowerCase()} for demo use.`,
        description: `A demo jewellery product created for the Crafty catalogue.`,
        careInstructions: "Keep dry and store separately.",
        status: "PUBLISHED",
        publishedAt: new Date(),
        isFeatured: i % 6 === 0,
        primaryCategoryId: categoryId,
        seoTitle: `${name} | Crafty`,
        seoDescription: `Shop ${name.toLowerCase()} at Crafty.`,
        seoKeywords: ["jewellery", "handmade", cats[i]],
        createdById: actorId,
        updatedById: actorId,
      },
    });
    const variant = await prisma.productVariant.upsert({
      where: { sku: `${baseSku}-STD` },
      update: {
        name: "Standard",
        priceInPaise: 49900 + i * 3500,
        status: "ACTIVE",
        colorId: colorIds.get(colorSlug),
        materialId: materialIds.get(materialSlug),
        deletedAt: null,
      },
      create: {
        productId: product.id,
        name: "Standard",
        sku: `${baseSku}-STD`,
        barcode: `891000${String(i + 1).padStart(7, "0")}`,
        priceInPaise: 49900 + i * 3500,
        compareAtPricePaise: 59900 + i * 3500,
        costInPaise: 25000 + i * 1800,
        status: "ACTIVE",
        isDefault: true,
        position: 0,
        colorId: colorIds.get(colorSlug),
        materialId: materialIds.get(materialSlug),
        optionValues: { size: "standard", finish: "polished" },
      },
    });
    await prisma.productCategory.upsert({
      where: { productId_categoryId: { productId: product.id, categoryId } },
      update: { position: 0 },
      create: { productId: product.id, categoryId, position: 0 },
    });
    await prisma.productMaterial.upsert({
      where: {
        productId_materialId: { productId: product.id, materialId: materialIds.get(materialSlug)! },
      },
      update: { isPrimary: true },
      create: {
        productId: product.id,
        materialId: materialIds.get(materialSlug)!,
        isPrimary: true,
      },
    });
    await prisma.productColor.upsert({
      where: { productId_colorId: { productId: product.id, colorId: colorIds.get(colorSlug)! } },
      update: { isPrimary: true },
      create: { productId: product.id, colorId: colorIds.get(colorSlug)!, isPrimary: true },
    });
    const collectionId = collectionIds.get(colls[i % colls.length])!;
    await prisma.productCollection.upsert({
      where: { productId_collectionId: { productId: product.id, collectionId } },
      update: { position: i },
      create: { productId: product.id, collectionId, position: i },
    });
    const tagId = tagIds.get(tags[i % tags.length])!;
    await prisma.productTag.upsert({
      where: { productId_tagId: { productId: product.id, tagId } },
      update: {},
      create: { productId: product.id, tagId },
    });
    if (i % 5 === 0)
      await prisma.productLabelAssignment.upsert({
        where: { productId_labelId: { productId: product.id, labelId: label.id } },
        update: {},
        create: { productId: product.id, labelId: label.id },
      });
    const onHand = 8 + (i % 23);
    const inventory = await prisma.inventoryItem.upsert({
      where: { variantId: variant.id },
      update: { onHand, reserved: 0, reorderPoint: 5, targetStock: 30, lastMovementAt: new Date() },
      create: {
        variantId: variant.id,
        onHand,
        reserved: 0,
        reorderPoint: 5,
        targetStock: 30,
        lastMovementAt: new Date(),
      },
    });
    await prisma.inventoryMovement.upsert({
      where: { idempotencyKey: `demo-initial-${variant.sku}` },
      update: { balanceAfter: onHand, quantityDelta: onHand },
      create: {
        inventoryItemId: inventory.id,
        type: "INITIAL_STOCK",
        quantityDelta: onHand,
        balanceBefore: 0,
        balanceAfter: onHand,
        unitCostInPaise: 25000 + i * 1800,
        reference: "DEMO-SEED",
        note: "Initial stock created by demo seed",
        idempotencyKey: `demo-initial-${variant.sku}`,
        actorId,
      },
    });
  }
  console.info(`Seeded ${names.length} demo products with variants and inventory.`);
}

async function main() {
  await seedAuthorization();
  await seedSeoSettings();
  await seedOperationalSettings();
  await seedSuperAdmin();
  await seedDemoCatalogue();
}

main()
  .catch((error: unknown) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
