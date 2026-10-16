import { PrismaD1 } from "@prisma/adapter-d1";
import { PrismaClient } from "../../generated/worker-prisma/index.js";
import { readRuntimeBinding } from "@/lib/runtime-env";

type D1Binding = ConstructorParameters<typeof PrismaD1>[0];
type Client = InstanceType<typeof PrismaClient>;
type D1Value = string | number | null | Uint8Array | ArrayBuffer;
type PreparedD1Statement = {
  bind(...values: D1Value[]): PreparedD1Statement;
};
type D1SqlResult = { meta: { changes: number } };
type D1SqlBinding = {
  prepare(query: string): PreparedD1Statement;
  batch(statements: PreparedD1Statement[]): Promise<D1SqlResult[]>;
};

export type AtomicSqlStatement = {
  sql: string;
  params?: D1Value[];
};

type PrismaD1Global = typeof globalThis & {
  __leeD1Prisma?: Client;
};

const globalForPrisma = globalThis as PrismaD1Global;

function requireDatabase(): D1SqlBinding {
  const database = readRuntimeBinding<D1SqlBinding>("DB");
  if (!database) {
    throw new Error("Missing Cloudflare D1 binding DB");
  }
  return database;
}

function createClient(): Client {
  const database = readRuntimeBinding<D1Binding>("DB");
  if (!database) {
    throw new Error("Missing Cloudflare D1 binding DB");
  }

  const client = new PrismaClient({ adapter: new PrismaD1(database) });

  // Prisma's D1 adapter ignores transaction boundaries. Keep unconverted
  // transaction-dependent paths fail-closed until they use D1 batch explicitly.
  return new Proxy(client, {
    get(target, property, receiver) {
      if (property === "$transaction") {
        return () => {
          throw new Error(
            "Prisma transactions are not supported by Cloudflare D1; this write path is disabled until it uses an atomic D1 operation.",
          );
        };
      }

      const value = Reflect.get(target, property, receiver);
      return typeof value === "function" ? value.bind(target) : value;
    },
  });
}

export async function runAtomicSqlBatch(
  statements: readonly AtomicSqlStatement[],
): Promise<number[]> {
  const database = requireDatabase();
  const results = await database.batch(
    statements.map((statement) =>
      database.prepare(statement.sql).bind(...(statement.params ?? [])),
    ),
  );
  return results.map((result) => result.meta.changes);
}

export const prisma = globalForPrisma.__leeD1Prisma ?? createClient();

if (!import.meta.env.PROD) {
  globalForPrisma.__leeD1Prisma = prisma;
}
