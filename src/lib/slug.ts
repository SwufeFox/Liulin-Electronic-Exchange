import { randomBytes } from "node:crypto";

/**
 * Slug 生成。
 *
 * 取舍：资源 URL 需要可读、可分享、可被搜索引擎理解。
 * 直接音译中文会丢掉语义（"jiliang-jingji-xue" 好，但无法自动生成），
 * 所以保留 CJK 字符本身 —— 现代浏览器与搜索引擎都能正确处理
 * `/post/计量经济学-2026春季期末复习资料`，而且对学生更友好。
 *
 * 唯一性由调用方通过 shortId 后缀保证。
 */

const RESERVED = new Set([
  "new",
  "edit",
  "search",
  "api",
  "admin",
  "u",
  "c",
  "t",
  "resources",
  "wanted",
  "experience",
  "login",
  "register",
  "me",
  "settings",
  "reports",
]);

/** 生成 6 位短随机码（base36），用于 slug 唯一后缀 */
export function shortId(length = 6): string {
  const bytes = randomBytes(length);
  const alphabet = "0123456789abcdefghijklmnopqrstuvwxyz";
  let out = "";
  for (let i = 0; i < length; i += 1) {
    out += alphabet[bytes[i]! % alphabet.length];
  }
  return out;
}

/**
 * 把任意标题转成 URL 片段。
 * - 保留字母、数字、CJK 文字
 * - 空白与下划线转连字符，其余字符丢弃
 * - 折叠连续连字符，去除首尾连字符
 */
export function slugify(input: string, maxLength = 80): string {
  const base = input
    .normalize("NFKC")
    .toLowerCase()
    // 保留：a-z 0-9、CJK 统一表意文字、空白、连字符
    .replace(/[^\p{Script=Han}a-z0-9\s-]/gu, "")
    .replace(/[\s_]+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");

  const trimmed = base.slice(0, maxLength).replace(/-$/, "");
  return trimmed;
}

/**
 * 生成带唯一后缀的 slug：`标题片段-abc123`。
 * 后缀放在末尾而非替换整个 slug，既保证唯一又保留可读性。
 */
export function buildSlug(title: string, suffix: string = shortId()): string {
  const base = slugify(title);
  if (!base) return `post-${suffix}`;
  if (RESERVED.has(base)) return `${base}-${suffix}`;
  return `${base}-${suffix}`;
}

/** 从 slug 末尾去掉唯一后缀，用于展示 */
export function slugBase(slug: string): string {
  return slug.replace(/-[0-9a-z]{6}$/, "");
}

/** 用户名合法性：3-20 位，字母数字下划线，必须以字母开头 */
export const USERNAME_PATTERN = /^[a-zA-Z][a-zA-Z0-9_]{2,19}$/;

export function normalizeUsername(input: string): string {
  return input.trim().toLowerCase();
}

/**
 * 还原 App Router 动态参数。
 *
 * Next 传给页面/路由处理器的 params 可能是「百分号编码」的
 * （中文 slug 会变成 %E4%BC%8D...），必须解码后才能与数据库里的值比较。
 * 已经是明文（不含 %）时原样返回；解码失败时回退到原值，避免 500。
 */
export function decodeParam(raw: string): string {
  if (!raw.includes("%")) return raw;
  try {
    return decodeURIComponent(raw);
  } catch {
    return raw;
  }
}

/** 标签 slug：统一走 slugify，中文标签保留汉字 */
export function tagSlug(name: string): string {
  return slugify(name, 32) || `tag-${shortId(4)}`;
}
