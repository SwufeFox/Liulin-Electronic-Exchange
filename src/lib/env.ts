/**
 * 环境变量读取与校验。任何模块都从这里取配置，不直接读 process.env。
 */
import "dotenv/config";
import path from "node:path";

function required(name: string, fallback?: string): string {
  const value = process.env[name] ?? fallback;
  if (value === undefined || value === "") {
    throw new Error(
      `缺少环境变量 ${name}。请复制 .env.example 为 .env 后重试。`,
    );
  }
  return value;
}

const authSecret = required("AUTH_SECRET", "lee-insecure-dev-secret");
if (
  process.env.NODE_ENV === "production" &&
  (
    authSecret === "lee-insecure-dev-secret" ||
    authSecret === "dev-only-insecure-secret-change-me-in-production" ||
    authSecret.length < 32
  )
) {
  throw new Error("生产环境 AUTH_SECRET 必须是至少 32 字符的随机值，不能使用示例密钥。");
}

export const env = {
  /** SQLite 连接串，形如 file:./dev.db（相对 prisma/ 目录） */
  databaseUrl: required("DATABASE_URL", "file:./dev.db"),

  /** 会话令牌哈希盐 & 匿名访客哈希盐 */
  authSecret,

  /** 站点根地址，用于 canonical / OG / sitemap 的绝对 URL */
  siteUrl: (
    process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000"
  ).replace(/\/$/, ""),

  /** 上传文件落盘目录（相对项目根） */
  storageDir: process.env.STORAGE_DIR ?? "storage",

  /** 单文件上传上限（字节） */
  maxUploadBytes: Number(process.env.MAX_UPLOAD_BYTES ?? 25 * 1024 * 1024),

  /** 是否开放注册 */
  registrationOpen: process.env.NEXT_PUBLIC_REGISTRATION_OPEN !== "false",
} as const;

export const IS_PRODUCTION = process.env.NODE_ENV === "production";

/**
 * 把 DATABASE_URL 解析为绝对文件路径。
 *
 * `.env` 里的 `file:./dev.db` 按约定是相对 `prisma/` 目录的（Prisma CLI 的规则），
 * 但运行时的 node:sqlite driver adapter 是按进程 cwd 解析的。
 * 两边必须指向同一个文件，所以这里统一解析一次。
 */
export function resolveDatabasePath(): string {
  const raw = env.databaseUrl.replace(/^file:/, "");
  if (path.isAbsolute(raw)) return raw;
  // 相对路径按 prisma/ 目录解析，与 Prisma CLI 保持一致
  return path.resolve(process.cwd(), "prisma", raw);
}

/** 上传文件的绝对存储根目录 */
export function resolveStorageDir(): string {
  if (path.isAbsolute(env.storageDir)) return env.storageDir;
  return path.resolve(/* turbopackIgnore: true */ process.cwd(), env.storageDir);
}

/** 解析数据库中的存储键，并拒绝逃逸出上传目录。 */
export function resolveStorageKey(storageKey: string): string {
  const root = path.resolve(resolveStorageDir());
  const resolved = path.resolve(root, storageKey);
  if (resolved !== root && !resolved.startsWith(`${root}${path.sep}`)) {
    throw new Error("非法存储路径");
  }
  return resolved;
}
