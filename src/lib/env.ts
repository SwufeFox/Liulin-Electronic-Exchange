/**
 * 环境变量读取与校验。任何模块都从这里取配置，不直接读 process.env。
 */
import path from "node:path";
import { IS_PRODUCTION, readRuntimeEnv } from "@/lib/runtime-env";
import { parseDailyEmailLimit } from "@/lib/daily-budget";

function required(name: string, fallback?: string): string {
  const value = readRuntimeEnv(name) ?? fallback;
  if (value === undefined || value === "") {
    throw new Error(
      `缺少环境变量 ${name}。请复制 .env.example 为 .env 后重试。`,
    );
  }
  return value;
}

const authSecret = required("AUTH_SECRET", "lee-insecure-dev-secret");
if (
  IS_PRODUCTION &&
  (
    authSecret === "lee-insecure-dev-secret" ||
    authSecret === "dev-only-insecure-secret-change-me-in-production" ||
    authSecret.length < 32
  )
) {
  throw new Error("生产环境 AUTH_SECRET 必须是至少 32 字符的随机值，不能使用示例密钥。");
}

function resolveSiteUrl(): string {
  const production = IS_PRODUCTION;
  const value =
    readRuntimeEnv("SITE_URL") ?? (production ? undefined : "http://localhost:3000");
  if (!value) {
    throw new Error("生产环境必须配置 HTTPS 站点根地址 SITE_URL。");
  }

  const url = new URL(value);
  if (
    production &&
    (url.protocol !== "https:" ||
      url.hostname === "localhost" ||
      url.hostname.endsWith(".localhost") ||
      url.hostname === "127.0.0.1" ||
      url.hostname === "[::1]")
  ) {
    throw new Error("生产环境 SITE_URL 必须是 HTTPS 公网地址，不能使用 localhost。");
  }

  return value.replace(/\/$/, "");
}

export type SmtpConfig = {
  host: string;
  port: number;
  secure: boolean;
  user: string;
  pass: string;
  from: string;
};

/** 邮件通道。缺任何一项就视为未配置，不在启动时抛错。 */
function readSmtp(): SmtpConfig | null {
  const host = readRuntimeEnv("SMTP_HOST");
  const user = readRuntimeEnv("SMTP_USER");
  const pass = readRuntimeEnv("SMTP_PASS");
  const from = readRuntimeEnv("SMTP_FROM")?.trim();
  if (!host || !user || !pass || !from) return null;
  const port = Number(readRuntimeEnv("SMTP_PORT") ?? 465);
  if (!Number.isInteger(port) || port <= 0) return null;
  const secureFlag = readRuntimeEnv("SMTP_SECURE");
  return {
    host,
    port,
    user,
    pass,
    from,
    secure: secureFlag ? secureFlag === "true" : port === 465,
  };
}

export const env = {
  /** SQLite 连接串，形如 file:./dev.db（相对 prisma/ 目录） */
  databaseUrl: required("DATABASE_URL", "file:./dev.db"),

  /** 会话令牌哈希盐 & 匿名访客哈希盐 */
  authSecret,

  /** 站点根地址，用于 canonical / OG / sitemap；生产须配置 HTTPS 公网地址。 */
  siteUrl: resolveSiteUrl(),

  /** 上传文件落盘目录（相对项目根） */
  storageDir: readRuntimeEnv("STORAGE_DIR") ?? "storage",

  /** 单文件上传上限（字节） */
  maxUploadBytes: Number(readRuntimeEnv("MAX_UPLOAD_BYTES") ?? 25 * 1024 * 1024),

  /** 是否开放注册 */
  registrationOpen: readRuntimeEnv("NEXT_PUBLIC_REGISTRATION_OPEN") !== "false",

  /** Google AdSense 配置；未设置时仅渲染稳定尺寸的广告占位。 */
  adsenseClient: readRuntimeEnv("NEXT_PUBLIC_ADSENSE_CLIENT"),
  adsenseSlots: {
    home: readRuntimeEnv("NEXT_PUBLIC_ADSENSE_SLOT_HOME"),
    market: readRuntimeEnv("NEXT_PUBLIC_ADSENSE_SLOT_MARKET"),
    post: readRuntimeEnv("NEXT_PUBLIC_ADSENSE_SLOT_POST"),
  },

  /** Worker send_email binding 的已验证发件地址。 */
  mailFrom: readRuntimeEnv("SMTP_FROM")?.trim(),

  /** UTC 每日邮件额度；非法配置或 0 关闭发送。 */
  dailyEmailLimit: parseDailyEmailLimit(readRuntimeEnv("DAILY_EMAIL_LIMIT")),

  /** 发信配置。未配置时邮件提示只能保存地址，不能真正发出。 */
  smtp: readSmtp(),
} as const;

export { IS_PRODUCTION };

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
  return path.resolve(/*turbopackIgnore: true*/ process.cwd(), env.storageDir);
}

/** 解析数据库中的存储键，并拒绝逃逸出上传目录。 */
export function resolveStorageKey(storageKey: string): string {
  const root = path.resolve(/*turbopackIgnore: true*/ resolveStorageDir());
  const resolved = path.resolve(/*turbopackIgnore: true*/ root, storageKey);
  if (resolved !== root && !resolved.startsWith(`${root}${path.sep}`)) {
    throw new Error("非法存储路径");
  }
  return resolved;
}
