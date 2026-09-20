import { PrismaClient } from "@prisma/client";
import { resolveDatabasePath } from "./env";
import { NodeSqliteAdapterFactory } from "./node-sqlite-adapter";

/**
 * Prisma 7 使用 driver adapter 连接 SQLite。
 * 这里直接使用 Node 22 内置的 node:sqlite，避免编译原生 better-sqlite3。
 */
const globalForPrisma = globalThis as unknown as {
  __leePrisma?: PrismaClient;
};

function createClient(): PrismaClient {
  const adapter = new NodeSqliteAdapterFactory({
    url: `file:${resolveDatabasePath()}`,
  });
  return new PrismaClient({ adapter });
}

export const prisma = globalForPrisma.__leePrisma ?? createClient();

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.__leePrisma = prisma;
}