import { PrismaPg } from "@prisma/adapter-pg";
import { Pool, type PoolConfig } from "pg";

import { getServerEnvironment } from "@/config/env";
import { PrismaClient } from "@/generated/prisma/client";

const prismaKey = Symbol.for("crafty.prisma.client");
const poolKey = Symbol.for("crafty.pg.pool");

type DatabaseGlobal = typeof globalThis & {
  [prismaKey]?: PrismaClient;
  [poolKey]?: Pool;
};

const databaseGlobal = globalThis as DatabaseGlobal;

function poolConfig(): PoolConfig {
  const env = getServerEnvironment();

  return {
    connectionString: env.databaseUrl,
    max: env.pgPoolMax,
    min: env.pgPoolMin,
    idleTimeoutMillis: env.pgPoolIdleTimeoutMs,
    connectionTimeoutMillis: env.pgConnectionTimeoutMs,
    maxLifetimeSeconds: env.pgPoolMaxLifetimeSeconds,
    query_timeout: env.pgQueryTimeoutMs,
    statement_timeout: env.pgStatementTimeoutMs,
    application_name: env.pgApplicationName,
    keepAlive: true,
    allowExitOnIdle: true,
  };
}

function getPool(): Pool {
  if (databaseGlobal[poolKey]) return databaseGlobal[poolKey];

  const pool = new Pool(poolConfig());
  databaseGlobal[poolKey] = pool;
  return pool;
}

function createPrismaClient(): PrismaClient {
  const adapter = new PrismaPg(getPool(), { disposeExternalPool: false });
  return new PrismaClient({ adapter });
}

function getPrismaClient(): PrismaClient {
  if (databaseGlobal[prismaKey]) return databaseGlobal[prismaKey];

  const client = createPrismaClient();
  databaseGlobal[prismaKey] = client;
  return client;
}

export async function checkDatabaseReadiness(): Promise<{ latencyMs: number }> {
  const startedAt = performance.now();
  await getPool().query("SELECT 1");
  return { latencyMs: Math.max(0, Math.round(performance.now() - startedAt)) };
}

export async function closeDatabase(): Promise<void> {
  const client = databaseGlobal[prismaKey];
  const pool = databaseGlobal[poolKey];

delete databaseGlobal[prismaKey];
delete databaseGlobal[poolKey];
  if (client) {
    await client.$disconnect();
  }

  if (pool) {
    await pool.end();
  }
}

// Lazily create one Prisma client and one pg Pool per Node.js process. Importing repositories during
// a production build therefore does not open PostgreSQL connections, while a running container reuses
// a bounded pool instead of creating a new pool for each operation.
export const prisma = new Proxy({} as PrismaClient, {
  get(_target, property) {
    const client = getPrismaClient();
    const value = Reflect.get(client, property, client) as unknown;
    return typeof value === "function" ? value.bind(client) : value;
  },
});
