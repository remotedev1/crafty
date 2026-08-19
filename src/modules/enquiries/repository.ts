import { randomUUID } from "node:crypto";

import { Prisma } from "@/generated/prisma/client";
import { getPublicEnvironment } from "@/config/env";
import { verifyImageKitAsset } from "@/modules/media/imagekit";
import { prisma } from "@/lib/db";
import {
  ENQUIRY_PAGE_SIZE,
  type EnquiryPriorityValue,
  type EnquiryStatusValue,
  type EnquiryTypeValue,
} from "@/modules/enquiries/constants";
import type {
  AssignableUser,
  CreateEnquiryInput,
  EnquiryDetail,
  EnquiryEventRecord,
  EnquiryListItem,
  EnquirySummary,
  PublicEnquiryContext,
} from "@/modules/enquiries/types";

function id(): string {
  return randomUUID().replaceAll("-", "");
}

function monthKey(date: Date): string {
  return `${date.getUTCFullYear()}${String(date.getUTCMonth() + 1).padStart(2, "0")}`;
}

async function nextEnquiryNumber(tx: Prisma.TransactionClient, date = new Date()): Promise<string> {
  const month = monthKey(date);
  const key = `ENQ:${month}`;
  const [row] = await tx.$queryRaw<Array<{ value: number }>>(Prisma.sql`
    INSERT INTO "document_sequence" ("key", "value", "updatedAt")
    VALUES (${key}, 1, ${date})
    ON CONFLICT ("key") DO UPDATE
    SET "value" = "document_sequence"."value" + 1,
        "updatedAt" = EXCLUDED."updatedAt"
    RETURNING "value"
  `);
  if (!row) throw new Error("Unable to allocate an enquiry number.");
  return `ENQ-${month}-${String(row.value).padStart(6, "0")}`;
}

type ProductContextRow = {
  productId: string;
  productName: string;
  productSlug: string;
  customizable: boolean;
  variantId: string | null;
  variantName: string | null;
  variantSku: string | null;
};

export async function getPublicEnquiryContext(
  productId: string | undefined,
): Promise<PublicEnquiryContext | null> {
  if (!productId?.trim()) return null;
  const rows = await prisma.$queryRaw<ProductContextRow[]>(Prisma.sql`
    SELECT p."id" AS "productId", p."name" AS "productName", p."slug" AS "productSlug",
           p."customizable", pv."id" AS "variantId", pv."name" AS "variantName",
           pv."sku" AS "variantSku"
    FROM "product" p
    LEFT JOIN "product_variant" pv ON pv."productId" = p."id"
      AND pv."deletedAt" IS NULL AND pv."status" = 'ACTIVE'
    WHERE p."id" = ${productId.trim()} AND p."deletedAt" IS NULL
      AND ((p."status" = 'PUBLISHED' AND (p."publishedAt" IS NULL OR p."publishedAt" <= NOW())) OR (p."status" = 'SCHEDULED' AND p."scheduledAt" <= NOW()))
    ORDER BY pv."position", pv."createdAt"
  `);
  const first = rows[0];
  if (!first) return null;
  return {
    productId: first.productId,
    productName: first.productName,
    productSlug: first.productSlug,
    customizable: first.customizable,
    variants: rows.flatMap((row) =>
      row.variantId && row.variantName && row.variantSku
        ? [{ id: row.variantId, name: row.variantName, sku: row.variantSku }]
        : [],
    ),
  };
}

async function validateProductSelection(
  tx: Prisma.TransactionClient,
  input: CreateEnquiryInput,
): Promise<void> {
  if (!input.productId && input.variantId) {
    throw new Error("A variant cannot be selected without a product.");
  }
  if (!input.productId) return;
  const [row] = await tx.$queryRaw<Array<{ productId: string; variantId: string | null }>>(
    Prisma.sql`
      SELECT p."id" AS "productId", pv."id" AS "variantId"
      FROM "product" p
      LEFT JOIN "product_variant" pv ON pv."productId" = p."id"
        AND pv."id" = ${input.variantId ?? null}
        AND pv."deletedAt" IS NULL AND pv."status" = 'ACTIVE'
      WHERE p."id" = ${input.productId} AND p."deletedAt" IS NULL
        AND ((p."status" = 'PUBLISHED' AND (p."publishedAt" IS NULL OR p."publishedAt" <= NOW())) OR (p."status" = 'SCHEDULED' AND p."scheduledAt" <= NOW()))
      LIMIT 1
    `,
  );
  if (!row) throw new Error("The selected product is no longer available.");
  if (input.variantId && !row.variantId) throw new Error("The selected variant is unavailable.");
}

function validateAttachmentOrigins(input: CreateEnquiryInput): void {
  if (!input.attachments.length) return;
  const endpoint = getPublicEnvironment().imageKitUrlEndpoint;
  if (!endpoint) throw new Error("Reference uploads are not configured.");
  const expectedHost = new URL(endpoint).host.toLowerCase();
  for (const attachment of input.attachments) {
    let url: URL;
    try {
      url = new URL(attachment.url);
    } catch {
      throw new Error("A reference image URL is invalid.");
    }
    if (url.protocol !== "https:" || url.host.toLowerCase() !== expectedHost) {
      throw new Error("A reference image did not originate from the configured ImageKit account.");
    }
  }
}

export async function createEnquiry(
  input: CreateEnquiryInput,
  context: Readonly<{ userId?: string; ipAddress?: string; userAgent?: string }>,
): Promise<Readonly<{ referenceNo: string; trackingToken: string }>> {
  validateAttachmentOrigins(input);
  const verifiedAttachments = await Promise.all(
    input.attachments.map((attachment) =>
      verifyImageKitAsset(attachment.fileId, { pathPrefix: "/crafty/enquiries/", requiredTag: "enquiry" }),
    ),
  );
  return prisma.$transaction(
    async (tx) => {
      await validateProductSelection(tx, input);
      const now = new Date();
      const enquiryId = id();
      const referenceNo = await nextEnquiryNumber(tx, now);
      const trackingToken = id();
      await tx.$executeRaw(Prisma.sql`
        INSERT INTO "enquiry" (
          "id", "referenceNo", "trackingToken", "type", "status", "priority", "source",
          "contactPreference", "productId", "variantId", "userId", "customerName",
          "customerEmail", "customerPhone", "subject", "message", "quantity",
          "preferredColor", "preferredMaterial", "preferredSize", "engravingText",
          "budgetMinPaise", "budgetMaxPaise", "desiredByDate", "version", "createdAt", "updatedAt"
        ) VALUES (
          ${enquiryId}, ${referenceNo}, ${trackingToken}, ${input.type}::"EnquiryType", 'NEW',
          'NORMAL', 'WEBSITE', ${input.contactPreference ?? null}::"EnquiryContactPreference",
          ${input.productId ?? null}, ${input.variantId ?? null}, ${context.userId ?? null},
          ${input.customerName}, ${input.customerEmail ?? null}, ${input.customerPhone ?? null},
          ${input.subject ?? null}, ${input.message}, ${input.quantity},
          ${input.preferredColor ?? null}, ${input.preferredMaterial ?? null},
          ${input.preferredSize ?? null}, ${input.engravingText ?? null},
          ${input.budgetMinPaise ?? null}, ${input.budgetMaxPaise ?? null},
          ${input.desiredByDate ?? null}, 1, ${now}, ${now}
        )
      `);
      for (const attachment of verifiedAttachments) {
        await tx.$executeRaw(Prisma.sql`
          INSERT INTO "enquiry_attachment" (
            "id", "enquiryId", "fileId", "name", "url", "thumbnailUrl", "filePath",
            "mimeType", "sizeBytes", "createdAt"
          ) VALUES (
            ${id()}, ${enquiryId}, ${attachment.fileId}, ${attachment.name}, ${attachment.url},
            ${attachment.thumbnailUrl ?? null}, ${attachment.filePath},
            ${attachment.mimeType ?? null}, ${attachment.sizeBytes ?? null}, ${now}
          )
          ON CONFLICT ("fileId") DO NOTHING
        `);
      }
      await tx.$executeRaw(Prisma.sql`
        INSERT INTO "enquiry_event" (
          "id", "enquiryId", "type", "newStatus", "note", "actorId", "createdAt"
        ) VALUES (
          ${id()}, ${enquiryId}, 'CREATED', 'NEW', 'Request submitted through the website.',
          ${context.userId ?? null}, ${now}
        )
      `);
      await tx.$executeRaw(Prisma.sql`
        INSERT INTO "audit_log" (
          "id", "action", "entity", "entityId", "metadata", "ipAddress", "userAgent", "userId", "createdAt"
        ) VALUES (
          ${id()}, 'CREATE', 'enquiry', ${enquiryId},
          ${JSON.stringify({ referenceNo, type: input.type })}::jsonb,
          ${context.ipAddress ?? null}, ${context.userAgent ?? null}, ${context.userId ?? null}, ${now}
        )
      `);
      return { referenceNo, trackingToken };
    },
    { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
  );
}

type ListRow = Omit<EnquiryListItem, "type" | "status" | "priority"> & {
  type: string;
  status: string;
  priority: string;
};

function mapListRow(row: ListRow): EnquiryListItem {
  return {
    ...row,
    type: row.type as EnquiryTypeValue,
    status: row.status as EnquiryStatusValue,
    priority: row.priority as EnquiryPriorityValue,
  };
}

export async function listCustomerEnquiries(userId: string): Promise<readonly EnquiryListItem[]> {
  const rows = await prisma.$queryRaw<ListRow[]>(Prisma.sql`
    SELECT e."id", e."referenceNo", e."trackingToken", e."type"::text AS "type",
           e."status"::text AS "status", e."priority"::text AS "priority", e."customerName",
           e."customerEmail", e."customerPhone", p."name" AS "productName",
           assigned."name" AS "assignedToName", e."createdAt", e."updatedAt"
    FROM "enquiry" e
    LEFT JOIN "product" p ON p."id" = e."productId"
    LEFT JOIN "user" assigned ON assigned."id" = e."assignedToId"
    WHERE e."userId" = ${userId}
    ORDER BY e."createdAt" DESC
    LIMIT 100
  `);
  return rows.map(mapListRow);
}

export async function listAdminEnquiries(
  input: Readonly<{
    query?: string;
    status?: EnquiryStatusValue | "ALL";
    type?: EnquiryTypeValue | "ALL";
    priority?: EnquiryPriorityValue | "ALL";
    page?: number;
  }>,
) {
  const query = input.query?.trim() ?? "";
  const page = Math.max(1, input.page ?? 1);
  const offset = (page - 1) * ENQUIRY_PAGE_SIZE;
  const pattern = `%${query}%`;
  const search = query
    ? Prisma.sql`AND (
        e."referenceNo" ILIKE ${pattern} OR e."customerName" ILIKE ${pattern} OR
        e."customerEmail" ILIKE ${pattern} OR e."customerPhone" ILIKE ${pattern} OR
        e."subject" ILIKE ${pattern} OR p."name" ILIKE ${pattern}
      )`
    : Prisma.empty;
  const status =
    input.status && input.status !== "ALL"
      ? Prisma.sql`AND e."status" = ${input.status}::"EnquiryStatus"`
      : Prisma.empty;
  const type =
    input.type && input.type !== "ALL"
      ? Prisma.sql`AND e."type" = ${input.type}::"EnquiryType"`
      : Prisma.empty;
  const priority =
    input.priority && input.priority !== "ALL"
      ? Prisma.sql`AND e."priority" = ${input.priority}::"EnquiryPriority"`
      : Prisma.empty;
  const base = Prisma.sql`
    FROM "enquiry" e
    LEFT JOIN "product" p ON p."id" = e."productId"
    LEFT JOIN "user" assigned ON assigned."id" = e."assignedToId"
    WHERE true ${search} ${status} ${type} ${priority}
  `;
  const [rows, countRows] = await Promise.all([
    prisma.$queryRaw<ListRow[]>(Prisma.sql`
      SELECT e."id", e."referenceNo", e."trackingToken", e."type"::text AS "type",
             e."status"::text AS "status", e."priority"::text AS "priority", e."customerName",
             e."customerEmail", e."customerPhone", p."name" AS "productName",
             assigned."name" AS "assignedToName", e."createdAt", e."updatedAt"
      ${base}
      ORDER BY
        CASE e."priority" WHEN 'URGENT' THEN 0 WHEN 'HIGH' THEN 1 WHEN 'NORMAL' THEN 2 ELSE 3 END,
        e."createdAt" DESC
      LIMIT ${ENQUIRY_PAGE_SIZE} OFFSET ${offset}
    `),
    prisma.$queryRaw<Array<{ total: bigint }>>(
      Prisma.sql`SELECT COUNT(*)::bigint AS "total" ${base}`,
    ),
  ]);
  const total = Number(countRows[0]?.total ?? 0);
  return {
    items: rows.map(mapListRow),
    total,
    page,
    pageCount: Math.max(1, Math.ceil(total / ENQUIRY_PAGE_SIZE)),
  };
}

export async function getEnquirySummary(): Promise<EnquirySummary> {
  const [row] = await prisma.$queryRaw<
    Array<{
      total: bigint;
      newCount: bigint;
      inProgress: bigint;
      quoted: bigint;
      urgent: bigint;
      closed: bigint;
    }>
  >(Prisma.sql`
    SELECT COUNT(*)::bigint AS "total",
      COUNT(*) FILTER (WHERE "status" = 'NEW')::bigint AS "newCount",
      COUNT(*) FILTER (WHERE "status" IN ('IN_REVIEW', 'CONTACTED'))::bigint AS "inProgress",
      COUNT(*) FILTER (WHERE "status" = 'QUOTED')::bigint AS "quoted",
      COUNT(*) FILTER (WHERE "priority" = 'URGENT' AND "status" NOT IN ('CLOSED', 'CANCELLED'))::bigint AS "urgent",
      COUNT(*) FILTER (WHERE "status" IN ('CLOSED', 'CANCELLED'))::bigint AS "closed"
    FROM "enquiry"
  `);
  return {
    total: Number(row?.total ?? 0),
    newCount: Number(row?.newCount ?? 0),
    inProgress: Number(row?.inProgress ?? 0),
    quoted: Number(row?.quoted ?? 0),
    urgent: Number(row?.urgent ?? 0),
    closed: Number(row?.closed ?? 0),
  };
}

type DetailHeader = Omit<
  EnquiryDetail,
  "attachments" | "events" | "type" | "status" | "priority" | "contactPreference"
> & {
  type: string;
  status: string;
  priority: string;
  contactPreference: string | null;
};

async function hydrateDetail(header: DetailHeader | undefined): Promise<EnquiryDetail | null> {
  if (!header) return null;
  const [attachments, events] = await Promise.all([
    prisma.$queryRaw<
      EnquiryDetail["attachments"] extends readonly (infer T)[] ? T[] : never
    >(Prisma.sql`
      SELECT "id", "fileId", "name", "url", "thumbnailUrl", "filePath", "mimeType",
             "sizeBytes", "createdAt"
      FROM "enquiry_attachment"
      WHERE "enquiryId" = ${header.id}
      ORDER BY "createdAt", "id"
    `),
    prisma.$queryRaw<
      Array<
        Omit<EnquiryEventRecord, "previousStatus" | "newStatus"> & {
          previousStatus: string | null;
          newStatus: string | null;
        }
      >
    >(Prisma.sql`
      SELECT ee."id", ee."type"::text AS "type", ee."previousStatus"::text AS "previousStatus",
             ee."newStatus"::text AS "newStatus", ee."note", u."name" AS "actorName", ee."createdAt"
      FROM "enquiry_event" ee
      LEFT JOIN "user" u ON u."id" = ee."actorId"
      WHERE ee."enquiryId" = ${header.id}
      ORDER BY ee."createdAt" DESC, ee."id" DESC
    `),
  ]);
  return {
    ...header,
    type: header.type as EnquiryTypeValue,
    status: header.status as EnquiryStatusValue,
    priority: header.priority as EnquiryPriorityValue,
    contactPreference: header.contactPreference as EnquiryDetail["contactPreference"],
    attachments,
    events: events.map((event) => ({
      ...event,
      previousStatus: event.previousStatus as EnquiryStatusValue | null,
      newStatus: event.newStatus as EnquiryStatusValue | null,
    })),
  };
}

const detailSelect = Prisma.sql`
  SELECT e."id", e."referenceNo", e."trackingToken", e."type"::text AS "type",
         e."status"::text AS "status", e."priority"::text AS "priority",
         e."contactPreference"::text AS "contactPreference", e."customerName", e."customerEmail",
         e."customerPhone", e."subject", e."message", e."quantity", e."preferredColor",
         e."preferredMaterial", e."preferredSize", e."engravingText", e."budgetMinPaise",
         e."budgetMaxPaise", e."desiredByDate", e."adminNotes", e."productId", p."name" AS "productName",
         p."slug" AS "productSlug", e."variantId", pv."name" AS "variantName", pv."sku" AS "variantSku",
         e."assignedToId", assigned."name" AS "assignedToName", e."version", e."contactedAt",
         e."closedAt", e."createdAt", e."updatedAt"
  FROM "enquiry" e
  LEFT JOIN "product" p ON p."id" = e."productId"
  LEFT JOIN "product_variant" pv ON pv."id" = e."variantId"
  LEFT JOIN "user" assigned ON assigned."id" = e."assignedToId"
`;

export async function getEnquiryDetailById(enquiryId: string): Promise<EnquiryDetail | null> {
  const [header] = await prisma.$queryRaw<DetailHeader[]>(Prisma.sql`
    ${detailSelect}
    WHERE e."id" = ${enquiryId}
    LIMIT 1
  `);
  return hydrateDetail(header);
}

export async function getEnquiryDetailByTrackingToken(
  token: string,
): Promise<EnquiryDetail | null> {
  const [header] = await prisma.$queryRaw<DetailHeader[]>(Prisma.sql`
    ${detailSelect}
    WHERE e."trackingToken" = ${token}
    LIMIT 1
  `);
  return hydrateDetail(header);
}

export async function listAssignableUsers(): Promise<readonly AssignableUser[]> {
  return prisma.$queryRaw<AssignableUser[]>(Prisma.sql`
    SELECT DISTINCT u."id", u."name", u."email"
    FROM "user" u
    JOIN "user_role" ur ON ur."userId" = u."id"
    JOIN "role" r ON r."id" = ur."roleId"
    WHERE u."status" = 'ACTIVE' AND r."key" <> 'CUSTOMER'
    ORDER BY u."name", u."email"
  `);
}

export async function updateEnquiry(
  enquiryId: string,
  input: Readonly<{
    status: EnquiryStatusValue;
    priority: EnquiryPriorityValue;
    assignedToId?: string;
    adminNotes?: string;
    note?: string;
    version: number;
  }>,
  actorId: string,
): Promise<void> {
  await prisma.$transaction(
    async (tx) => {
      const [current] = await tx.$queryRaw<
        Array<{
          status: string;
          priority: string;
          assignedToId: string | null;
          adminNotes: string | null;
          version: number;
        }>
      >(Prisma.sql`
        SELECT "status"::text AS "status", "priority"::text AS "priority", "assignedToId", "adminNotes", "version"
        FROM "enquiry" WHERE "id" = ${enquiryId} FOR UPDATE
      `);
      if (!current) throw new Error("Enquiry not found.");
      if (current.version !== input.version) {
        throw new Error("This enquiry was updated by another user. Reload and try again.");
      }
      if (input.assignedToId) {
        const [assignee] = await tx.$queryRaw<Array<{ id: string }>>(Prisma.sql`
          SELECT "id" FROM "user" WHERE "id" = ${input.assignedToId} AND "status" = 'ACTIVE' LIMIT 1
        `);
        if (!assignee) throw new Error("The selected assignee is unavailable.");
      }
      const now = new Date();
      const isClosing = input.status === "CLOSED" || input.status === "CANCELLED";
      const contacted = input.status === "CONTACTED";
      await tx.$executeRaw(Prisma.sql`
        UPDATE "enquiry"
        SET "status" = ${input.status}::"EnquiryStatus",
            "priority" = ${input.priority}::"EnquiryPriority",
            "assignedToId" = ${input.assignedToId ?? null},
            "adminNotes" = ${input.adminNotes ?? null},
            "contactedAt" = CASE WHEN ${contacted} THEN COALESCE("contactedAt", ${now}::timestamp) ELSE "contactedAt" END,
            "closedAt" = CASE WHEN ${isClosing} THEN ${now}::timestamp ELSE NULL::timestamp END,
            "version" = "version" + 1,
            "updatedAt" = ${now}::timestamp
        WHERE "id" = ${enquiryId}
      `);
      if (current.status !== input.status) {
        await tx.$executeRaw(Prisma.sql`
          INSERT INTO "enquiry_event" (
            "id", "enquiryId", "type", "previousStatus", "newStatus", "note", "actorId", "createdAt"
          ) VALUES (
            ${id()}, ${enquiryId}, 'STATUS_CHANGED', ${current.status}::"EnquiryStatus",
            ${input.status}::"EnquiryStatus", ${input.note ?? null}, ${actorId}, ${now}::timestamp
          )
        `);
      } else if (input.note) {
        await tx.$executeRaw(Prisma.sql`
          INSERT INTO "enquiry_event" ("id", "enquiryId", "type", "note", "actorId", "createdAt")
          VALUES (${id()}, ${enquiryId}, 'NOTE_ADDED', ${input.note}, ${actorId}, ${now}::timestamp)
        `);
      }
      if (current.assignedToId !== (input.assignedToId ?? null)) {
        await tx.$executeRaw(Prisma.sql`
          INSERT INTO "enquiry_event" ("id", "enquiryId", "type", "actorId", "metadata", "createdAt")
          VALUES (
            ${id()}, ${enquiryId}, 'ASSIGNED', ${actorId},
            ${JSON.stringify({ assignedToId: input.assignedToId ?? null })}::jsonb, ${now}::timestamp
          )
        `);
      }
      if (
        current.priority !== input.priority ||
        current.adminNotes !== (input.adminNotes ?? null)
      ) {
        await tx.$executeRaw(Prisma.sql`
          INSERT INTO "enquiry_event" ("id", "enquiryId", "type", "actorId", "metadata", "createdAt")
          VALUES (
            ${id()}, ${enquiryId}, 'UPDATED', ${actorId},
            ${JSON.stringify({
              previousPriority: current.priority,
              priority: input.priority,
              internalNotesUpdated: current.adminNotes !== (input.adminNotes ?? null),
            })}::jsonb, ${now}::timestamp
          )
        `);
      }
      await tx.$executeRaw(Prisma.sql`
        INSERT INTO "audit_log" (
          "id", "action", "entity", "entityId", "metadata", "userId", "createdAt"
        ) VALUES (
          ${id()}, 'UPDATE', 'enquiry', ${enquiryId},
          ${JSON.stringify({ status: input.status, priority: input.priority })}::jsonb,
          ${actorId}, ${now}::timestamp
        )
      `);
    },
    { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
  );
}
