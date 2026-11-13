import type { NextConfig } from "next";

const useBuildWorkerThreads = process.env.LEE_BUILD_WORKER_THREADS === "1";

const contentSecurityPolicy = [
  "default-src 'self'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
  "object-src 'none'",
  "img-src 'self' data: https:",
  "font-src 'self' data:",
  "style-src 'self' 'unsafe-inline'",
  `script-src 'self' 'unsafe-inline' https://pagead2.googlesyndication.com https://www.googletagservices.com${process.env.NODE_ENV === "development" ? " 'unsafe-eval'" : ""}`,
  "frame-src https://googleads.g.doubleclick.net https://tpc.googlesyndication.com",
  `connect-src 'self' https://pagead2.googlesyndication.com https://*.doubleclick.net${process.env.NODE_ENV === "development" ? " ws: wss:" : ""}`,
].join("; ");

const nextConfig: NextConfig = {
  allowedDevOrigins: ["127.0.0.1"],
  distDir: process.env.LEE_DEBUG_MODE === "1" ? ".next-ux-temp" : ".next",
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
      // 目前只接收文本和外链；为最长正文及 multipart 元数据保留余量。
      bodySizeLimit: "128kb",
    },
  },
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: [
          { key: "Content-Security-Policy", value: contentSecurityPolicy },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          {
            key: "Permissions-Policy",
            value: "camera=(), microphone=(), geolocation=()",
          },
        ],
      },
    ];
  },
  async redirects() {
    return [
      {
        source: "/guidelines",
        destination: "/eura",
        permanent: true,
      },
      {
        source: "/about",
        destination: "/eura",
        permanent: true,
      },
      {
        source: "/privacy",
        destination: "/eura",
        permanent: true,
      },
    ];
  },
};

export default nextConfig;