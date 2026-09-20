import { PRICE_FREE } from "./domain";

/**
 * 价格展示：数据库存「分」，展示为人民币。
 * ¥2 而不是 ¥2.00；只有出现角分时才显示小数。
 */
export function formatPrice(cents: number): string {
  if (cents <= PRICE_FREE) return "免费";
  const yuan = cents / 100;
  return `¥${Number.isInteger(yuan) ? yuan : yuan.toFixed(2)}`;
}

/** 价格是否免费 */
export function isFree(cents: number): boolean {
  return cents <= PRICE_FREE;
}

/**
 * 挂牌编号：站内统一展示成 #00001。
 * 位数固定 5 位，列表和详情页里对齐时不跳动。
 */
export function formatPostNo(seq: number): string {
  if (!Number.isFinite(seq) || seq <= 0) return "#-----";
  return `#${String(Math.trunc(seq)).padStart(5, "0")}`;
}

/**
 * 紧凑数字：交易所行情表要一眼读完，不做 1,234,567 这种长串。
 * 10000 以下保留精确值（小站阶段精确值更有信息量）。
 */
export function formatCount(n: number): string {
  if (!Number.isFinite(n) || n < 0) return "0";
  if (n < 10_000) return String(Math.round(n));
  if (n < 100_000_000) {
    const w = n / 10_000;
    return `${w >= 100 ? Math.round(w) : w.toFixed(1).replace(/\.0$/, "")}万`;
  }
  return `${(n / 100_000_000).toFixed(1).replace(/\.0$/, "")}亿`;
}

/** 带千分位的精确数字，用于统计面板 */
export function formatNumber(n: number): string {
  if (!Number.isFinite(n)) return "0";
  return Math.round(n).toLocaleString("zh-CN");
}

/** 文件体积 */
export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return "0 B";
  const units = ["B", "KB", "MB", "GB", "TB"];
  const i = Math.min(
    units.length - 1,
    Math.floor(Math.log(bytes) / Math.log(1024)),
  );
  const value = bytes / 1024 ** i;
  return `${value >= 100 || i === 0 ? Math.round(value) : value.toFixed(1)} ${units[i]}`;
}

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

/** 相对时间（中文） */
export function formatRelativeTime(input: Date | string | number): string {
  const date = input instanceof Date ? input : new Date(input);
  const diff = Date.now() - date.getTime();

  if (Number.isNaN(diff)) return "";
  if (diff < 0) return formatDate(date);
  if (diff < MINUTE) return "刚刚";
  if (diff < HOUR) return `${Math.floor(diff / MINUTE)} 分钟前`;
  if (diff < DAY) return `${Math.floor(diff / HOUR)} 小时前`;
  if (diff < 30 * DAY) return `${Math.floor(diff / DAY)} 天前`;
  return formatDate(date);
}

/** 绝对日期 YYYY-MM-DD */
export function formatDate(input: Date | string | number): string {
  const date = input instanceof Date ? input : new Date(input);
  if (Number.isNaN(date.getTime())) return "";
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

/** 绝对时间（含时分） */
export function formatDateTime(input: Date | string | number): string {
  const date = input instanceof Date ? input : new Date(input);
  if (Number.isNaN(date.getTime())) return "";
  const hh = String(date.getHours()).padStart(2, "0");
  const mm = String(date.getMinutes()).padStart(2, "0");
  return `${formatDate(date)} ${hh}:${mm}`;
}

/** 按 UTC+8 自然日取 YYYY-MM-DD，用于 MarketStat.date 聚合键 */
export function statDateKey(date: Date = new Date()): string {
  const shifted = new Date(date.getTime() + 8 * HOUR);
  return shifted.toISOString().slice(0, 10);
}

/** 统计日期往前推 n 天 */
export function statDateKeyOffset(days: number, from: Date = new Date()): string {
  return statDateKey(new Date(from.getTime() + days * DAY));
}
