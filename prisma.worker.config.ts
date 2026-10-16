import { defineConfig } from "prisma/config";

export default defineConfig({
  schema: "prisma/worker/schema.prisma",
  migrations: {
    path: "prisma/worker/migrations",
  },
  datasource: {
    url: "file:./dev.db",
  },
});
