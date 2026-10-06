import "dotenv/config";
import path from "node:path";
import { defineConfig, env } from "prisma/config";

const databaseUrl = env("DATABASE_URL");
const sqlitePath = databaseUrl.startsWith("file:") ? databaseUrl.slice("file:".length) : null;
const datasourceUrl =
  sqlitePath !== null && !path.isAbsolute(sqlitePath)
    ? `file:./${path.posix.join("prisma", sqlitePath.replaceAll("\\", "/"))}`
    : databaseUrl;

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
    seed: "node --experimental-strip-types prisma/seed.ts",
  },
  datasource: {
    url: datasourceUrl,
  },
});
