import { spawnSync } from "node:child_process";

const mode = process.argv[2];
const nextArgs = process.argv.slice(3);

Object.assign(process.env, {
  LEE_DEBUG_MODE: "1",
  DATABASE_URL: "file:./debug.db",
  STORAGE_DIR: "storage-debug",
  SITE_URL: process.env.DEBUG_SITE_URL ?? "https://preview.invalid",
  AUTH_SECRET: "local-debug-only-secret-do-not-deploy-2026",
});

if (mode === "build") {
  const npmCli = process.env.npm_execpath;
  if (!npmCli) {
    throw new Error("Run the debug build with `npm run build:debug`.");
  }

  console.log("Resetting the isolated seeded database at prisma/debug.db.");
  const seed = spawnSync(process.execPath, [npmCli, "run", "db:reset"], {
    env: process.env,
    stdio: "inherit",
  });
  if (seed.error) throw seed.error;
  if (seed.status !== 0) process.exit(seed.status ?? 1);

  process.env.LEE_BUILD_WORKER_THREADS = "1";
  process.argv = [process.argv[0], "next", "build", ...nextArgs];
  await import("next/dist/bin/next");
} else if (mode === "start") {
  process.argv = [process.argv[0], "next", "start", "--hostname", "127.0.0.1", ...nextArgs];
  await import("next/dist/bin/next");
} else {
  throw new Error(
    "Usage: node scripts/debug-preview.mjs <build|start> [Next.js arguments]",
  );
}
