import type { NextConfig } from "next";

const useBuildWorkerThreads = process.env.LEE_BUILD_WORKER_THREADS === "1";

const nextConfig: NextConfig = {
  distDir: process.env.LEE_DEBUG_MODE === "1" ? ".next-debug" : ".next",
  reactStrictMode: true,
  // Prisma 保持 external，SQLite 通过项目内的 node:sqlite driver adapter 访问。
  serverExternalPackages: ["@prisma/client", "@prisma/driver-adapter-utils"],
  // `npm run verify` 会显式执行 tsc 和 eslint。
  typescript: {
    ignoreBuildErrors: true,
  },
  experimental: {
    // 受限环境无法 fork 子进程时，构建脚本会打开 worker threads。
    ...(useBuildWorkerThreads ? { workerThreads: true } : {}),
    serverActions: {
      bodySizeLimit: "26mb",
    },
  },
};

export default nextConfig;