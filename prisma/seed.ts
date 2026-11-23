import "dotenv/config";

import { randomUUID } from "node:crypto";
import { auth } from "../src/lib/auth";
import { prisma } from "../src/lib/db";
import { permissionDefinitions, roleDefinitions, ROLE_KEYS } from "../src/modules/auth/permissions";

type RoleKind = "super-admin" | "admin" | "inventory" | "content" | "customer";
type DemoUser = {
  role: RoleKind;
  name: string;
  emailKey: string;
  passwordKey: string;
  email: string;
};

const PASSWORD = "CraftyDemo123!";
const users: DemoUser[] = [
  {
    role: "super-admin",
    name: "Crafty Super Admin",
    emailKey: "E2E_SUPER_ADMIN_EMAIL",
    passwordKey: "E2E_SUPER_ADMIN_PASSWORD",
    email: "superadmin@crafty.demo",
  },
  {
    role: "admin",
    name: "Crafty Admin",
    emailKey: "E2E_ADMIN_EMAIL",
    passwordKey: "E2E_ADMIN_PASSWORD",
    email: "admin@crafty.demo",
  },
  {
    role: "inventory",
    name: "Crafty Inventory Manager",
    emailKey: "E2E_INVENTORY_EMAIL",
    passwordKey: "E2E_INVENTORY_PASSWORD",
    email: "inventory@crafty.demo",
  },
  {
    role: "content",
    name: "Crafty Content Manager",
    emailKey: "E2E_CONTENT_EMAIL",
    passwordKey: "E2E_CONTENT_PASSWORD",
    email: "content@crafty.demo",
  },
  {
    role: "customer",
    name: "Crafty Customer",
    emailKey: "E2E_CUSTOMER_EMAIL",
    passwordKey: "E2E_CUSTOMER_PASSWORD",
    email: "customer@crafty.demo",
  },
];

const extraCustomers = [
  ["Meera Nair", "meera@crafty.demo"],
  ["Riya Sharma", "riya@crafty.demo"],
  ["Ananya Rao", "ananya@crafty.demo"],
  ["Kabir Singh", "kabir@crafty.demo"],
] as const;

const productData = [
  [
    "Celestial Gold Ring",
    "rings",
    "gold-plated-brass",
    "gold",
    189900,
    "https://images.unsplash.com/photo-1605100804763-247f67b3557e?auto=format&fit=crop&w=1200&q=85",
  ],
  [
    "Solitaire Promise Ring",
    "rings",
    "sterling-silver",
    "silver",
    229900,
    "https://images.unsplash.com/photo-1603561596112-db1d2d140b8c?auto=format&fit=crop&w=1200&q=85",
  ],
  [
    "Pearl Drop Earrings",
    "earrings",
    "freshwater-pearl",
    "white",
    129900,
    "https://images.unsplash.com/photo-1535632066927-ab7c9ab60908?auto=format&fit=crop&w=1200&q=85",
  ],
  [
    "Emerald Halo Earrings",
    "earrings",
    "cubic-zirconia",
    "green",
    179900,
    "https://images.unsplash.com/photo-1635767798638-3e25273a8236?auto=format&fit=crop&w=1200&q=85",
  ],
  [
    "Classic Gold Hoops",
    "earrings",
    "gold-plated-brass",
    "gold",
    99900,
    "https://images.unsplash.com/photo-1630019852942-f89202989a59?auto=format&fit=crop&w=1200&q=85",
  ],
  [
    "Layered Coin Necklace",
    "necklaces",
    "gold-plated-brass",
    "gold",
    199900,
    "https://images.unsplash.com/photo-1599643478518-a784e5dc4c8f?auto=format&fit=crop&w=1200&q=85",
  ],
  [
    "Minimal Bar Necklace",
    "necklaces",
    "sterling-silver",
    "silver",
    139900,
    "https://images.unsplash.com/photo-1617038220319-276d3cfab638?auto=format&fit=crop&w=1200&q=85",
  ],
  [
    "Pearl Charm Bracelet",
    "bracelets",
    "freshwater-pearl",
    "white",
    149900,
    "https://images.unsplash.com/photo-1611591437281-460bfbe1220a?auto=format&fit=crop&w=1200&q=85",
  ],
  [
    "Evil Eye Bracelet",
    "bracelets",
    "glass-beads",
    "blue",
    89900,
    "https://images.unsplash.com/photo-1573408301185-9146fe634ad0?auto=format&fit=crop&w=1200&q=85",
  ],
  [
    "Crystal Tennis Bracelet",
    "bracelets",
    "cubic-zirconia",
    "silver",
    249900,
    "https://images.unsplash.com/photo-1611652022419-a9419f74343d?auto=format&fit=crop&w=1200&q=85",
  ],
  [
    "Temple Mangalsutra",
    "mangalsutra",
    "gold-plated-brass",
    "black",
    279900,
    "https://images.unsplash.com/photo-1617038260897-41a1f14a8ca0?auto=format&fit=crop&w=1200&q=85",
  ],
  [
    "Bridal Jewellery Set",
    "jewellery-sets",
    "gold-plated-brass",
    "multicolor",
    699900,
    "https://images.unsplash.com/photo-1611085583191-a3b181a88401?auto=format&fit=crop&w=1200&q=85",
  ],
] as const;

const names: Record<string, string> = {
  rings: "Rings",
  earrings: "Earrings",
  necklaces: "Necklaces",
  bracelets: "Bracelets",
  mangalsutra: "Mangalsutra",
  "jewellery-sets": "Jewellery Sets",
  "gold-plated-brass": "Gold Plated Brass",
  "sterling-silver": "Sterling Silver",
  "freshwater-pearl": "Freshwater Pearl",
  "cubic-zirconia": "Cubic Zirconia",
  "glass-beads": "Glass Beads",
};
const colors: Record<string, [string, string]> = {
  gold: ["Gold", "#D4AF37"],
  silver: ["Silver", "#C0C0C0"],
  white: ["White", "#FFFFFF"],
  green: ["Green", "#198754"],
  blue: ["Blue", "#2563EB"],
  black: ["Black", "#111111"],
  multicolor: ["Multicolor", "#C026D3"],
};

const env = (key: string, fallback: string) => process.env[key]?.trim() || fallback;
const slug = (value: string) =>
  value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
const daysAgo = (days: number) => new Date(Date.now() - days * 86400000);
const daysAhead = (days: number) => new Date(Date.now() + days * 86400000);

async function seedAuthorization() {
  for (const [key, name] of permissionDefinitions) {
    await prisma.permission.upsert({ where: { key }, update: { name }, create: { key, name } });
  }
  for (const definition of roleDefinitions) {
    const role = await prisma.role.upsert({
      where: { key: definition.key },
      update: { name: definition.name, description: definition.description },
      create: {
        key: definition.key,
        name: definition.name,
        description: definition.description,
        isSystem: true,
      },
    });
    const permissionRows = await prisma.permission.findMany({
      where: { key: { in: [...definition.permissions] } },
      select: { id: true },
    });
    await prisma.rolePermission.deleteMany({ where: { roleId: role.id } });
    await prisma.rolePermission.createMany({
      data: permissionRows.map(({ id }) => ({ roleId: role.id, permissionId: id })),
      skipDuplicates: true,
    });
  }
}

async function roleId(kind: RoleKind) {
  const roleKeys: Record<RoleKind, string> = {
    "super-admin": ROLE_KEYS.superAdmin,
    admin: ROLE_KEYS.admin,
    inventory: ROLE_KEYS.inventoryManager,
    content: ROLE_KEYS.contentManager,
    customer: ROLE_KEYS.customer,
  };
  const role = await prisma.role.findUnique({
    where: { key: roleKeys[kind] },
    select: { id: true },
  });

  if (!role) {
    throw new Error(`Role not found for ${kind} (${roleKeys[kind]})`);
  }

  return role.id;
}

async function createUser(def: DemoUser) {
  const email = env(def.emailKey, def.email).toLowerCase();
  // Keep seeded user IDs stable because business records reference these actors.
  const existingUser = await prisma.user.findUnique({
    where: { email },
    select: { id: true },
  });

  const id =
    existingUser?.id ??
    (
      await auth.api.signUpEmail({
        body: {
          name: def.name,
          email,
          password: env(def.passwordKey, PASSWORD),
          callbackURL: "/account",
        },
      })
    ).user.id;
  const assignedRoleId = await roleId(def.role);

  await prisma.$transaction(async (transaction) => {
    await transaction.user.update({
      where: { id },
      data: { name: def.name, emailVerified: true, status: "ACTIVE" },
    });
    await transaction.session.deleteMany({ where: { userId: id } });
    await transaction.userRole.deleteMany({ where: { userId: id } });
    await transaction.userRole.create({
      data: { userId: id, roleId: assignedRoleId, assignedBy: "crafty-demo-seed" },
    });
  });

  return prisma.user.findUniqueOrThrow({ where: { id } });
}

async function seedUsers() {
  const map = new Map<string, Awaited<ReturnType<typeof createUser>>>();
  for (const def of users) map.set(def.role, await createUser(def));
  for (const [name, email] of extraCustomers) {
    map.set(
      email,
      await createUser({
        role: "customer",
        name,
        email,
        emailKey: `UNUSED_${slug(name)}`,
        passwordKey: "SEED_CUSTOMER_PASSWORD",
      }),
    );
  }
  return map;
}

async function seedCatalogue(adminId: string) {
  const categoryIds = new Map<string, string>();

  for (const categorySlug of [...new Set(productData.map((item) => item[1]))]) {
    const categoryName = names[categorySlug];

    if (!categoryName) {
      throw new Error(`Missing category name for slug: ${categorySlug}`);
    }

    const row = await prisma.category.upsert({
      where: { path: `/${categorySlug}` },
      update: {
        name: categoryName,
        status: "ACTIVE",
        isFeatured: true,
        deletedAt: null,
        updatedById: adminId,
      },
      create: {
        name: categoryName,
        slug: categorySlug,
        path: `/${categorySlug}`,
        status: "ACTIVE",
        depth: 0,
        isFeatured: true,
        createdById: adminId,
        updatedById: adminId,
      },
    });

    categoryIds.set(categorySlug, row.id);
  }

  const materialIds = new Map<string, string>();

  for (const materialSlug of [...new Set(productData.map((item) => item[2]))]) {
    const materialName = names[materialSlug];

    if (!materialName) {
      throw new Error(`Missing material name for slug: ${materialSlug}`);
    }

    const row = await prisma.material.upsert({
      where: { slug: materialSlug },
      update: {
        name: materialName,
        status: "ACTIVE",
        deletedAt: null,
        updatedById: adminId,
      },
      create: {
        name: materialName,
        slug: materialSlug,
        status: "ACTIVE",
        createdById: adminId,
        updatedById: adminId,
      },
    });

    materialIds.set(materialSlug, row.id);
  }

  const colorIds = new Map<string, string>();

  for (const colorSlug of [...new Set(productData.map((item) => item[3]))]) {
    const colorDefinition = colors[colorSlug];

    if (!colorDefinition) {
      throw new Error(`Missing color definition for slug: ${colorSlug}`);
    }

    const [colorName, hexCode] = colorDefinition;

    const row = await prisma.color.upsert({
      where: { slug: colorSlug },
      update: {
        name: colorName,
        hexCode,
        status: "ACTIVE",
        deletedAt: null,
        updatedById: adminId,
      },
      create: {
        name: colorName,
        slug: colorSlug,
        hexCode,
        status: "ACTIVE",
        createdById: adminId,
        updatedById: adminId,
      },
    });

    colorIds.set(colorSlug, row.id);
  }

  const collection = await prisma.collection.upsert({
    where: { slug: "crafty-demo-edit" },
    update: {
      name: "Crafty Demo Edit",
      status: "ACTIVE",
      isFeatured: true,
      deletedAt: null,
      updatedById: adminId,
    },
    create: {
      name: "Crafty Demo Edit",
      slug: "crafty-demo-edit",
      status: "ACTIVE",
      isFeatured: true,
      createdById: adminId,
      updatedById: adminId,
    },
  });

  const seeded: Array<{
    product: Awaited<ReturnType<typeof prisma.product.upsert>>;
    variant: Awaited<ReturnType<typeof prisma.productVariant.upsert>>;
    media: Awaited<ReturnType<typeof prisma.mediaAsset.upsert>>;
    index: number;
  }> = [];

  for (const [index, productRow] of productData.entries()) {
    const [productName, categorySlug, materialSlug, colorSlug, priceInPaise, imageUrl] = productRow;

    const categoryId = categoryIds.get(categorySlug);
    const materialId = materialIds.get(materialSlug);
    const colorId = colorIds.get(colorSlug);

    if (!categoryId) {
      throw new Error(`Category ID not found for slug: ${categorySlug}`);
    }

    if (!materialId) {
      throw new Error(`Material ID not found for slug: ${materialSlug}`);
    }

    if (!colorId) {
      throw new Error(`Color ID not found for slug: ${colorSlug}`);
    }

    const baseSku = `DEMO-${String(index + 1).padStart(4, "0")}`;
    const sku = `${baseSku}-STD`;
    const productSlug = slug(productName);
    const fileId = `unsplash-demo-${index + 1}`;

    const media = await prisma.mediaAsset.upsert({
      where: { fileId },
      update: {
        name: `${productName} photo`,
        url: imageUrl,
        thumbnailUrl: imageUrl,
        filePath: `/external/unsplash/${productSlug}.jpg`,
        mimeType: "image/jpeg",
        width: 1200,
        height: 1200,
        altText: productName,
        tags: ["demo", "unsplash", categorySlug],
        customMetadata: {
          provider: "unsplash",
          sourceUrl: imageUrl,
        },
        uploadedById: adminId,
      },
      create: {
        fileId,
        name: `${productName} photo`,
        url: imageUrl,
        thumbnailUrl: imageUrl,
        filePath: `/external/unsplash/${productSlug}.jpg`,
        mimeType: "image/jpeg",
        width: 1200,
        height: 1200,
        altText: productName,
        tags: ["demo", "unsplash", categorySlug],
        customMetadata: {
          provider: "unsplash",
          sourceUrl: imageUrl,
        },
        uploadedById: adminId,
      },
    });

    const product = await prisma.product.upsert({
      where: { baseSku },
      update: {
        name: productName,
        slug: productSlug,
        status: "PUBLISHED",
        publishedAt: daysAgo(90 - index * 3),
        isFeatured: index % 4 === 0,
        primaryCategoryId: categoryId,
        ogImageId: media.id,
        deletedAt: null,
        updatedById: adminId,
      },
      create: {
        name: productName,
        slug: productSlug,
        baseSku,
        barcode: `890900${String(index + 1).padStart(7, "0")}`,
        shortDescription: `Handcrafted ${productName.toLowerCase()} for the Crafty demo.`,
        description:
          "Demonstration product with media, stock, reviews, wishlists and order history.",
        careInstructions: "Keep dry and store separately.",
        status: "PUBLISHED",
        isFeatured: index % 4 === 0,
        customizable: index % 3 === 0,
        publishedAt: daysAgo(90 - index * 3),
        primaryCategoryId: categoryId,
        seoTitle: `${productName} | Crafty`,
        seoDescription: `Shop ${productName.toLowerCase()} at Crafty.`,
        seoKeywords: ["jewellery", categorySlug],
        ogImageId: media.id,
        createdById: adminId,
        updatedById: adminId,
      },
    });

    const variant = await prisma.productVariant.upsert({
      where: { sku },
      update: {
        productId: product.id,
        name: "Standard",
        priceInPaise,
        compareAtPricePaise: priceInPaise + 30_000,
        costInPaise: Math.round(priceInPaise * 0.46),
        status: "ACTIVE",
        isDefault: true,
        colorId,
        materialId,
        deletedAt: null,
      },
      create: {
        productId: product.id,
        name: "Standard",
        sku,
        barcode: `891000${String(index + 1).padStart(7, "0")}`,
        priceInPaise,
        compareAtPricePaise: priceInPaise + 30_000,
        costInPaise: Math.round(priceInPaise * 0.46),
        status: "ACTIVE",
        isDefault: true,
        position: 0,
        optionValues: {
          size: "standard",
          finish: "polished",
        },
        colorId,
        materialId,
      },
    });

    await prisma.productCategory.upsert({
      where: {
        productId_categoryId: {
          productId: product.id,
          categoryId,
        },
      },
      update: { position: 0 },
      create: {
        productId: product.id,
        categoryId,
        position: 0,
      },
    });

    await prisma.productCollection.upsert({
      where: {
        productId_collectionId: {
          productId: product.id,
          collectionId: collection.id,
        },
      },
      update: { position: index },
      create: {
        productId: product.id,
        collectionId: collection.id,
        position: index,
      },
    });

    await prisma.productMaterial.upsert({
      where: {
        productId_materialId: {
          productId: product.id,
          materialId,
        },
      },
      update: { isPrimary: true },
      create: {
        productId: product.id,
        materialId,
        isPrimary: true,
      },
    });

    await prisma.productColor.upsert({
      where: {
        productId_colorId: {
          productId: product.id,
          colorId,
        },
      },
      update: { isPrimary: true },
      create: {
        productId: product.id,
        colorId,
        isPrimary: true,
      },
    });

    await prisma.productMedia.upsert({
      where: {
        productId_mediaAssetId_role: {
          productId: product.id,
          mediaAssetId: media.id,
          role: "COVER",
        },
      },
      update: {
        position: 0,
        altText: productName,
      },
      create: {
        productId: product.id,
        mediaAssetId: media.id,
        role: "COVER",
        position: 0,
        altText: productName,
      },
    });

    await prisma.productVariantMedia.upsert({
      where: {
        variantId_mediaAssetId: {
          variantId: variant.id,
          mediaAssetId: media.id,
        },
      },
      update: {
        position: 0,
        altText: productName,
      },
      create: {
        variantId: variant.id,
        mediaAssetId: media.id,
        position: 0,
        altText: productName,
      },
    });

    seeded.push({
      product,
      variant,
      media,
      index,
    });
  }

  return seeded;
}

async function seedInventory(items: Awaited<ReturnType<typeof seedCatalogue>>, actorId: string) {
  for (const item of items) {
    const onHand = item.index % 7 === 0 ? 0 : item.index % 5 === 0 ? 3 : 12 + item.index;
    const reserved = onHand > 5 && item.index % 3 === 0 ? 2 : 0;
    const inventory = await prisma.inventoryItem.upsert({
      where: { variantId: item.variant.id },
      update: {
        onHand,
        reserved,
        reorderPoint: 5,
        targetStock: 30,
        lastMovementAt: daysAgo(item.index),
      },
      create: {
        variantId: item.variant.id,
        onHand,
        reserved,
        reorderPoint: 5,
        targetStock: 30,
        lastMovementAt: daysAgo(item.index),
      },
    });
    await prisma.inventoryMovement.upsert({
      where: { idempotencyKey: `demo-opening-${item.variant.sku}` },
      update: { quantityDelta: onHand, balanceAfter: onHand },
      create: {
        inventoryItemId: inventory.id,
        type: "INITIAL_STOCK",
        quantityDelta: onHand,
        balanceBefore: 0,
        balanceAfter: onHand,
        unitCostInPaise: item.variant.costInPaise,
        reference: "CRAFTY-DEMO",
        note: "Opening demo inventory",
        idempotencyKey: `demo-opening-${item.variant.sku}`,
        actorId,
        occurredAt: daysAgo(120 - item.index * 2),
      },
    });
  }
}

async function seedCustomerFlow(
  userMap: Map<string, Awaited<ReturnType<typeof createUser>>>,
  items: Awaited<ReturnType<typeof seedCatalogue>>,
  adminId: string,
) {
  const customers = [
    userMap.get("customer"),
    ...extraCustomers.map(([, email]) => userMap.get(email)),
  ].filter(Boolean) as Awaited<ReturnType<typeof createUser>>[];
  for (const [i, customer] of customers.entries()) {
    const wishlist = await prisma.wishlist.upsert({
      where: { userId: customer.id },
      update: { name: `${customer.name}'s Wishlist`, isPublic: i % 2 === 0 },
      create: {
        userId: customer.id,
        name: `${customer.name}'s Wishlist`,
        shareToken: `demo-wishlist-${customer.id}`,
        isPublic: i % 2 === 0,
      },
    });
    for (const item of items.slice(i, i + 3))
      await prisma.wishlistItem.upsert({
        where: { wishlistId_productId: { wishlistId: wishlist.id, productId: item.product.id } },
        update: {},
        create: { wishlistId: wishlist.id, productId: item.product.id },
      });
    const reviewItem = items.at(i % items.length);

    if (!reviewItem) {
      throw new Error(`Review product not found at index ${i}`);
    }

    await prisma.productReview.upsert({
      where: { productId_userId: { productId: reviewItem.product.id, userId: customer.id } },
      update: {
        rating: 5 - (i % 3),
        status: i % 3 === 2 ? "PENDING" : "APPROVED",
        deletedAt: null,
      },
      create: {
        productId: reviewItem.product.id,
        userId: customer.id,
        displayName: customer.name,
        rating: 5 - (i % 3),
        title: "Beautiful product",
        body: "The product matched the photographs and arrived in gift-ready packaging.",
        status: i % 3 === 2 ? "PENDING" : "APPROVED",
        verifiedPurchase: true,
        moderatedById: i % 3 === 2 ? null : adminId,
        moderatedAt: i % 3 === 2 ? null : daysAgo(i + 1),
        publishedAt: i % 3 === 2 ? null : daysAgo(i + 1),
      },
    });
    const enquiryItem = items.at((i + 2) % items.length);

    if (!enquiryItem) {
      throw new Error(`Enquiry product not found at index ${i}`);
    }

    await prisma.enquiry.upsert({
      where: { referenceNo: `ENQ-DEMO-${String(i + 1).padStart(4, "0")}` },
      update: { status: i % 2 ? "QUOTED" : "IN_REVIEW", assignedToId: adminId },
      create: {
        referenceNo: `ENQ-DEMO-${String(i + 1).padStart(4, "0")}`,
        trackingToken: `demo-${randomUUID()}`,
        type: i % 2 ? "PRODUCT" : "CUSTOMIZATION",
        status: i % 2 ? "QUOTED" : "IN_REVIEW",
        priority: i === 0 ? "HIGH" : "NORMAL",
        source: "WEBSITE",
        contactPreference: "WHATSAPP",
        productId: enquiryItem.product.id,
        variantId: enquiryItem.variant.id,
        userId: customer.id,
        assignedToId: adminId,
        customerName: customer.name,
        customerEmail: customer.email,
        customerPhone: `+91990000${String(i + 10).padStart(4, "0")}`,
        subject: `Customization for ${enquiryItem.product.name}`,
        message: "Please confirm customization and delivery options.",
        quantity: 1,
        budgetMinPaise: 100000,
        budgetMaxPaise: 500000,
        desiredByDate: daysAhead(30 + i * 5),
        adminNotes: "Demo enquiry",
      },
    });
  }
}

async function seedOrders(
  userMap: Map<string, Awaited<ReturnType<typeof createUser>>>,
  items: Awaited<ReturnType<typeof seedCatalogue>>,
) {
  const customers = [
    userMap.get("customer"),
    ...extraCustomers.map(([, email]) => userMap.get(email)),
  ].filter(Boolean) as Awaited<ReturnType<typeof createUser>>[];
  const states = [
    ["PENDING_PAYMENT", "CREATED"],
    ["PAYMENT_PENDING", "PENDING"],
    ["CONFIRMED", "COMPLETED"],
    ["PROCESSING", "COMPLETED"],
    ["SHIPPED", "COMPLETED"],
    ["DELIVERED", "COMPLETED"],
    ["PAYMENT_FAILED", "FAILED"],
    ["CANCELLED", "FAILED"],
    ["REFUNDED", "REFUNDED"],
  ] as const;
  if (customers.length === 0) {
    throw new Error("No customers are available for order seeding");
  }

  if (items.length === 0) {
    throw new Error("No catalogue items are available for order seeding");
  }

  for (const [i, state] of states.entries()) {
    const [status, paymentStatus] = state;
    const customer = customers.at(i % customers.length);
    const item = items.at(i % items.length);

    if (!customer) {
      throw new Error(`Order customer not found at index ${i}`);
    }

    if (!item) {
      throw new Error(`Order item not found at index ${i}`);
    }
    const quantity = i % 3 === 0 ? 2 : 1;
    const subtotal = item.variant.priceInPaise * quantity;
    const shipping = subtotal >= 299900 ? 0 : 9900;
    const tax = Math.round(subtotal * 0.03);
    const total = subtotal + shipping + tax;
    const orderNumber = `ORD-DEMO-${String(i + 1).padStart(5, "0")}`;
    const order = await prisma.onlineOrder.upsert({
      where: { orderNumber },
      update: {
        status,
        paymentStatus,
        subtotalInPaise: subtotal,
        shippingInPaise: shipping,
        taxInPaise: tax,
        totalInPaise: total,
      },
      create: {
        orderNumber,
        checkoutKey: `checkout-demo-${i + 1}`,
        userId: customer.id,
        status,
        paymentStatus,
        paymentProviderKey: "phonepe",
        currencyCode: "INR",
        customerName: customer.name,
        customerEmail: customer.email,
        customerPhone: `+91980000${String(i + 20).padStart(4, "0")}`,
        shippingLine1: `${20 + i}, Demo Layout`,
        shippingLine2: "Near Crafty Studio",
        shippingLocality: i % 2 ? "Mysuru" : "Bengaluru",
        shippingRegion: "Karnataka",
        shippingPostalCode: i % 2 ? "570001" : "560001",
        shippingCountryCode: "IN",
        subtotalInPaise: subtotal,
        discountInPaise: 0,
        shippingInPaise: shipping,
        taxInPaise: tax,
        totalInPaise: total,
        reservationExpiresAt: ["PENDING_PAYMENT", "PAYMENT_PENDING"].includes(status)
          ? daysAhead(1)
          : daysAgo(10),
        notes: `Demo ${status}`,
        confirmedAt: ["CONFIRMED", "PROCESSING", "SHIPPED", "DELIVERED", "REFUNDED"].includes(
          status,
        )
          ? daysAgo(10)
          : null,
        cancelledAt: status === "CANCELLED" ? daysAgo(4) : null,
        createdAt: daysAgo(30 - i * 2),
      },
    });
    await prisma.onlineOrderItem.upsert({
      where: { orderId_variantId: { orderId: order.id, variantId: item.variant.id } },
      update: {
        quantity,
        unitPriceInPaise: item.variant.priceInPaise,
        lineTotalInPaise: subtotal,
        imageUrlSnapshot: item.media.url,
      },
      create: {
        orderId: order.id,
        variantId: item.variant.id,
        quantity,
        unitPriceInPaise: item.variant.priceInPaise,
        lineTotalInPaise: subtotal,
        skuSnapshot: item.variant.sku,
        productNameSnapshot: item.product.name,
        variantNameSnapshot: item.variant.name,
        imageUrlSnapshot: item.media.url,
      },
    });
    const merchantReference = `PHONEPE-DEMO-${String(i + 1).padStart(5, "0")}`;
    await prisma.paymentAttempt.upsert({
      where: { merchantReference },
      update: { status: paymentStatus, amountInPaise: total },
      create: {
        orderId: order.id,
        providerKey: "phonepe",
        merchantReference,
        providerOrderId: ["COMPLETED", "REFUNDED"].includes(paymentStatus)
          ? `PP-DEMO-${i + 1}`
          : null,
        status: paymentStatus,
        amountInPaise: total,
        failureCode: paymentStatus === "FAILED" ? "PAYMENT_DECLINED" : null,
        failureMessage: paymentStatus === "FAILED" ? "Demonstration payment failure" : null,
        providerResponse: { demo: true, status: paymentStatus },
      },
    });
    await prisma.paymentWebhookEvent.upsert({
      where: {
        providerKey_eventHash: { providerKey: "phonepe", eventHash: `demo-webhook-${i + 1}` },
      },
      update: { processed: true },
      create: {
        providerKey: "phonepe",
        eventHash: `demo-webhook-${i + 1}`,
        eventType: `PAYMENT_${paymentStatus}`,
        merchantReference,
        payload: { demo: true, status: paymentStatus },
        processed: true,
        processingResult: `Demo ${paymentStatus}`,
        receivedAt: daysAgo(20 - i),
        processedAt: daysAgo(20 - i),
      },
    });
  }
}


async function repairDemoCommerceIntegrity() {
  // The demo database is intentionally reusable across test runs. Older Crafty
  // seed revisions produced a few records that pre-date today's final integrity
  // invariants, so normalize those legacy demo rows idempotently.
  await prisma.$executeRawUnsafe(`
    WITH normalized AS (
      SELECT "id",
        GREATEST("discountInPaise", 0) AS discount_value,
        GREATEST("taxInPaise", 0) AS tax_value,
        GREATEST("paidInPaise", "refundedInPaise", 0) AS paid_value,
        GREATEST("refundedInPaise", 0) AS refunded_value,
        GREATEST(
          "totalInPaise",
          "paidInPaise",
          "refundedInPaise",
          "taxInPaise",
          0
        ) AS total_value
      FROM "sale"
      WHERE "subtotalInPaise" < 0
         OR "discountInPaise" < 0
         OR "taxInPaise" < 0
         OR "totalInPaise" < 0
         OR "paidInPaise" < 0
         OR "refundedInPaise" < 0
         OR "discountInPaise" > "subtotalInPaise"
         OR "totalInPaise" <> "subtotalInPaise" - "discountInPaise" + "taxInPaise"
         OR "paidInPaise" > "totalInPaise"
         OR "refundedInPaise" > "paidInPaise"
    )
    UPDATE "sale" s
    SET "discountInPaise" = n.discount_value,
        "taxInPaise" = n.tax_value,
        "paidInPaise" = n.paid_value,
        "refundedInPaise" = LEAST(n.refunded_value, n.paid_value),
        "totalInPaise" = n.total_value,
        "subtotalInPaise" = n.total_value + n.discount_value - n.tax_value,
        "updatedAt" = NOW(),
        "version" = "version" + 1
    FROM normalized n
    WHERE s."id" = n."id"
  `);

  // Repair only finalized legacy orders that are missing their sale link. This
  // catches old demo rows regardless of their historic order-number format while
  // leaving already coherent customer/test orders untouched.
  const finalized = await prisma.onlineOrder.findMany({
    where: {
      saleId: null,
      status: { in: ["CONFIRMED", "PROCESSING", "SHIPPED", "DELIVERED", "REFUNDED"] },
    },
    include: { items: true },
    orderBy: { createdAt: "asc" },
  });

  for (const order of finalized) {
    const refunded = order.status === "REFUNDED";
    const saleSubtotal = order.totalInPaise + order.discountInPaise - order.taxInPaise;
    const sale = await prisma.sale.upsert({
      where: { saleNumber: order.orderNumber },
      update: {
        status: refunded ? "RETURNED" : "COMPLETED",
        channel: "WEBSITE",
        paymentStatus: refunded ? "REFUNDED" : "PAID",
        paymentMethod: order.paymentProviderKey === "phonepe" ? "PHONEPE" : "OTHER",
        customerName: order.customerName,
        customerEmail: order.customerEmail,
        customerPhone: order.customerPhone,
        subtotalInPaise: saleSubtotal,
        discountInPaise: order.discountInPaise,
        taxInPaise: order.taxInPaise,
        totalInPaise: order.totalInPaise,
        paidInPaise: order.totalInPaise,
        refundedInPaise: refunded ? order.totalInPaise : 0,
        completedAt: order.confirmedAt ?? order.createdAt,
        updatedById: order.userId,
        completedById: order.userId,
      },
      create: {
        saleNumber: order.orderNumber,
        status: refunded ? "RETURNED" : "COMPLETED",
        channel: "WEBSITE",
        paymentStatus: refunded ? "REFUNDED" : "PAID",
        paymentMethod: order.paymentProviderKey === "phonepe" ? "PHONEPE" : "OTHER",
        customerName: order.customerName,
        customerEmail: order.customerEmail,
        customerPhone: order.customerPhone,
        subtotalInPaise: saleSubtotal,
        discountInPaise: order.discountInPaise,
        taxInPaise: order.taxInPaise,
        totalInPaise: order.totalInPaise,
        paidInPaise: order.totalInPaise,
        refundedInPaise: refunded ? order.totalInPaise : 0,
        completedAt: order.confirmedAt ?? order.createdAt,
        createdById: order.userId,
        updatedById: order.userId,
        completedById: order.userId,
      },
    });

    await prisma.onlineOrder.update({
      where: { id: order.id },
      data: { saleId: sale.id },
    });

    for (const line of order.items) {
      const inventory = await prisma.inventoryItem.findUnique({
        where: { variantId: line.variantId },
      });
      if (!inventory) {
        throw new Error(`Finalized order ${order.orderNumber} has no inventory item.`);
      }

      const saleItem = await prisma.saleItem.upsert({
        where: { saleId_variantId: { saleId: sale.id, variantId: line.variantId } },
        update: {
          quantity: line.quantity,
          reservedQuantity: 0,
          fulfilledQuantity: line.quantity,
          returnedQuantity: refunded ? line.quantity : 0,
          unitPriceInPaise: line.unitPriceInPaise,
          discountInPaise: 0,
          taxInPaise: 0,
          lineTotalInPaise: line.lineTotalInPaise,
          skuSnapshot: line.skuSnapshot,
          productNameSnapshot: line.productNameSnapshot,
          variantNameSnapshot: line.variantNameSnapshot,
        },
        create: {
          saleId: sale.id,
          variantId: line.variantId,
          quantity: line.quantity,
          reservedQuantity: 0,
          fulfilledQuantity: line.quantity,
          returnedQuantity: refunded ? line.quantity : 0,
          unitPriceInPaise: line.unitPriceInPaise,
          discountInPaise: 0,
          taxInPaise: 0,
          lineTotalInPaise: line.lineTotalInPaise,
          skuSnapshot: line.skuSnapshot,
          productNameSnapshot: line.productNameSnapshot,
          variantNameSnapshot: line.variantNameSnapshot,
        },
      });

      // These are historical backfill rows. Do not mutate today's inventory
      // balance while reconstructing history; make the movement arithmetic end at
      // the currently persisted balance instead.
      await prisma.inventoryMovement.upsert({
        where: { idempotencyKey: `online-order-stock:${order.id}:${line.variantId}` },
        update: {
          orderId: order.id,
          type: "SALE_OUT",
          quantityDelta: -line.quantity,
          balanceBefore: inventory.onHand + line.quantity,
          balanceAfter: inventory.onHand,
          reference: order.orderNumber,
          actorId: order.userId,
        },
        create: {
          inventoryItemId: inventory.id,
          orderId: order.id,
          type: "SALE_OUT",
          quantityDelta: -line.quantity,
          balanceBefore: inventory.onHand + line.quantity,
          balanceAfter: inventory.onHand,
          reference: order.orderNumber,
          idempotencyKey: `online-order-stock:${order.id}:${line.variantId}`,
          actorId: order.userId,
          occurredAt: order.confirmedAt ?? order.createdAt,
        },
      });

      const reservation = await prisma.inventoryReservationMovement.findFirst({
        where: {
          inventoryItemId: inventory.id,
          type: "RESERVE",
          OR: [
            { orderId: order.id },
            { idempotencyKey: `online-order-reserve:${order.id}:${line.variantId}` },
          ],
        },
        select: { id: true },
      });
      if (reservation) {
        await prisma.inventoryReservationMovement.update({
          where: { id: reservation.id },
          data: { orderId: order.id },
        });
      } else {
        await prisma.inventoryReservationMovement.create({
          data: {
            inventoryItemId: inventory.id,
            orderId: order.id,
            type: "RESERVE",
            quantityDelta: line.quantity,
            reservedBefore: 0,
            reservedAfter: line.quantity,
            reference: order.orderNumber,
            idempotencyKey: `online-order-reserve:${order.id}:${line.variantId}`,
            actorId: order.userId,
            occurredAt: order.createdAt,
          },
        });
      }

      await prisma.inventoryReservationMovement.upsert({
        where: { idempotencyKey: `online-order-consume:${order.id}:${line.variantId}` },
        update: {
          orderId: order.id,
          type: "CONSUME",
          quantityDelta: -line.quantity,
          reservedBefore: line.quantity,
          reservedAfter: 0,
          saleId: sale.id,
          saleItemId: saleItem.id,
          reference: order.orderNumber,
          actorId: order.userId,
        },
        create: {
          inventoryItemId: inventory.id,
          orderId: order.id,
          type: "CONSUME",
          quantityDelta: -line.quantity,
          reservedBefore: line.quantity,
          reservedAfter: 0,
          saleId: sale.id,
          saleItemId: saleItem.id,
          reference: order.orderNumber,
          idempotencyKey: `online-order-consume:${order.id}:${line.variantId}`,
          actorId: order.userId,
          occurredAt: order.confirmedAt ?? order.createdAt,
        },
      });
    }
  }
}

async function main() {
  console.log("Crafty complete demonstration seed");
  await seedAuthorization();
  const userMap = await seedUsers();
  const admin = userMap.get("admin");
  const inventory = userMap.get("inventory");
  const owner = userMap.get("super-admin") ?? admin;

  if (!admin) {
    throw new Error("Admin seed user was not created");
  }

  if (!inventory) {
    throw new Error("Inventory seed user was not created");
  }

  if (!owner) {
    throw new Error("Super Admin seed user was not created");
  }

  await prisma.businessSettings.upsert({
    where: { id: "default" },
    update: {},
    create: { id: "default", brandName: "Crafty", updatedById: owner.id },
  });
  await prisma.seoSiteSettings.upsert({
    where: { id: "default" },
    update: {},
    create: { id: "default", organizationName: "Crafty", defaultTitle: "Crafty", updatedById: owner.id },
  });
  await prisma.notificationSettings.upsert({ where: { id: "default" }, update: {}, create: { id: "default" } });
  await prisma.maintenanceSettings.upsert({ where: { id: "default" }, update: {}, create: { id: "default", updatedById: owner.id } });
  await prisma.commerceSettings.upsert({ where: { id: "default" }, update: {}, create: { id: "default", updatedById: owner.id } });
  await prisma.appSetup.upsert({
    where: { id: "default" },
    update: { completedAt: new Date(), completedById: owner.id, attemptId: null, attemptStartedAt: null, lastError: null },
    create: { id: "default", completedAt: new Date(), completedById: owner.id },
  });

  const items = await seedCatalogue(admin.id);
  await seedInventory(items, inventory.id);
  await seedCustomerFlow(userMap, items, admin.id);
  await seedOrders(userMap, items);
  await repairDemoCommerceIntegrity();
  console.table({
    users: await prisma.user.count(),
    products: await prisma.product.count(),
    media: await prisma.mediaAsset.count(),
    inventory: await prisma.inventoryItem.count(),
    wishlists: await prisma.wishlist.count(),
    reviews: await prisma.productReview.count(),
    enquiries: await prisma.enquiry.count(),
    orders: await prisma.onlineOrder.count(),
    payments: await prisma.paymentAttempt.count(),
  });
  console.log("Demo password:", PASSWORD);
}

main()
  .catch((error: unknown) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => prisma.$disconnect());
