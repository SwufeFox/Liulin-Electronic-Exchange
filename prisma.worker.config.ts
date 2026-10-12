import "dotenv/config";
import { defineConfig, env } from "prisma/config";

export default defineConfig({
  schema: "prisma/worker/schema.prisma",
  migrations: {
    path: "prisma/worker/migrations",
  },
  datasource: {
    url: env("WORKER_DATABASE_URL"),
  },
});
