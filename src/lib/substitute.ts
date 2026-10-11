/**
 * 代课市场 —— 与市集完全分开的独立交易市场。
 *
 * 口径参照期权行情盘：
 * - 时段（连续 2-3 节）= 行权价那一行
 * - 两侧方向 = 看涨 / 看跌：求代课（我出报酬找人替我上）/ 接代课（我去上，收报酬）
 * - 每侧各有出价、在场笔数、已成交
 */

export const SUBSTITUTE_KIND = "SUBSTITUTE";

export type ClassSession = "MORNING" | "AFTERNOON" | "EVENING";

/** 交易方向。SEEK 对应行情盘左侧，TAKE 对应右侧。 */
export type SubSide = "SEEK" | "TAKE";

export const SUB_SIDES = ["SEEK", "TAKE"] as const;

export const SUB_SIDE_META: Record<
  SubSide,
  { label: string; short: string; action: string; description: string; tone: "info" | "warning" }
> = {
  SEEK: {
    label: "求代课",
    short: "求",
    action: "发布需求",
    description: "我需要有人替我上这节课，我出报酬",
    tone: "info",
  },
  TAKE: {
    label: "接代课",
    short: "接",
    action: "发布供给",
    description: "我可以去上这节课，我收报酬",
    tone: "warning",
  },
};

export type SubstituteSlot = {
  id: string;
  session: ClassSession;
  sessionLabel: string;
  start: number;
  end: number;
  periods: number;
  /** 上午第 1-2 节 */
  label: string;
  /** 显示在行情盘中间列的短标签 */
  ticker: string;
};

const SESSIONS: Array<{ key: ClassSession; label: string; count: number; offset: number }> = [
  { key: "MORNING", label: "上午", count: 4, offset: 0 },
  { key: "AFTERNOON", label: "下午", count: 5, offset: 4 },
  { key: "EVENING", label: "晚上", count: 3, offset: 9 },
];

export const CLASS_PERIODS_PER_DAY = SESSIONS.reduce((sum, session) => sum + session.count, 0);

export function getClassSessions() {
  return SESSIONS.map((session) => ({ ...session }));
}

/**
 * 生成同一时段内连续 2-3 节的组合。
 * 不跨越上午 / 下午 / 晚上的课间，所以每个组合都落在同一个半天里。
 */
export function getSubstituteSlots(): SubstituteSlot[] {
  return SESSIONS.flatMap(({ key, label, count, offset }) => {
    const slots: SubstituteSlot[] = [];
    for (let periods = 2; periods <= 3; periods += 1) {
      for (let localStart = 1; localStart + periods - 1 <= count; localStart += 1) {
        const localEnd = localStart + periods - 1;
        const start = offset + localStart;
        const end = offset + localEnd;
        slots.push({
          // 已有挂单依赖本地节次 ID；只统一展示为全日第 1–12 节。
          id: `${key.toLowerCase()}-${localStart}-${localEnd}`,
          session: key,
          sessionLabel: label,
          start,
          end,
          periods,
          label: `${label}第 ${start}-${end} 节`,
          ticker: `${start}-${end}`,
        });
      }
    }
    return slots.sort((a, b) => a.start - b.start || a.end - b.end);
  });
}

const SLOT_BY_ID = new Map(getSubstituteSlots().map((slot) => [slot.id, slot]));

export function findSubstituteSlot(slotId: string | null | undefined): SubstituteSlot | null {
  if (!slotId) return null;
  return SLOT_BY_ID.get(slotId) ?? null;
}

export function getSubstituteSlotSummary() {
  const slots = getSubstituteSlots();
  return SESSIONS.map(({ key, label, count }) => ({
    key,
    label,
    count,
    combinations: slots.filter((slot) => slot.session === key).length,
  }));
}

// ---------------------------------------------------------------------------
// 日期：代课按「哪一天」撮合，默认看未来一周。
// ---------------------------------------------------------------------------

/** 严格验证真实存在的 YYYY-MM-DD 日期。 */
export function isValidSubstituteDate(dateKey: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateKey)) return false;
  const date = new Date(`${dateKey}T00:00:00.000Z`);
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === dateKey;
}

/** UTC+8 自然日的 YYYY-MM-DD。 */
export function substituteDateKey(date: Date): string {
  const shifted = new Date(date.getTime() + 8 * 60 * 60 * 1000);
  return shifted.toISOString().slice(0, 10);
}

export function todaySubstituteDate(): string {
  return substituteDateKey(new Date());
}

export function addSubstituteDays(dateKey: string, days: number): string {
  const base = new Date(`${dateKey}T00:00:00.000Z`);
  base.setUTCDate(base.getUTCDate() + days);
  return base.toISOString().slice(0, 10);
}

const WEEKDAYS = ["周日", "周一", "周二", "周三", "周四", "周五", "周六"] as const;

/** 交易日标签：今天 / 明天 / 周三 03-12 */
export function formatSubstituteDate(dateKey: string, today = todaySubstituteDate()): string {
  if (dateKey === today) return "今天";
  if (dateKey === addSubstituteDays(today, 1)) return "明天";
  const date = new Date(`${dateKey}T00:00:00.000Z`);
  if (Number.isNaN(date.getTime())) return dateKey;
  const weekday = WEEKDAYS[date.getUTCDay()] ?? "";
  return `${weekday} ${dateKey.slice(5)}`;
}

/** 行情盘默认展示的交易日历：今天起 7 天。 */
export function getSubstituteTradingDays(days = 7, today = todaySubstituteDate()) {
  return Array.from({ length: days }, (_, index) => {
    const key = addSubstituteDays(today, index);
    return { key, label: formatSubstituteDate(key, today), index };
  });
}

// ---------------------------------------------------------------------------
// 报价
// ---------------------------------------------------------------------------

/** 每节报酬（分）。0 = 免费帮忙（人情代课）。 */
export function formatSubstitutePrice(cents: number): string {
  if (!Number.isFinite(cents) || cents <= 0) return "人情";
  const yuan = cents / 100;
  return `¥${Number.isInteger(yuan) ? yuan : yuan.toFixed(2)}`;
}

/** 每节单价乘以节数：这笔代课的总报酬。 */
export function substituteTotalCents(priceCents: number, periods: number): number {
  return Math.max(0, Math.round(priceCents)) * Math.max(1, Math.round(periods));
}

/** 撮合价差（分）：求代课出价 - 接代课要价。正值代表存在可成交区间。 */
export function substituteSpreadCents(
  seekBest: number | null,
  takeBest: number | null,
): number | null {
  if (seekBest === null || takeBest === null) return null;
  return seekBest - takeBest;
}

/**
 * 价差展示。价差可以是负数（要价高于出价），也可以正好为 0，
 * 所以不能复用 formatSubstitutePrice —— 那个把 0 当作「人情代课」。
 */
export function formatSubstituteSpread(cents: number | null): string {
  if (cents === null || !Number.isFinite(cents)) return "—";
  const yuan = Math.abs(cents) / 100;
  const body = Number.isInteger(yuan) ? String(yuan) : yuan.toFixed(2);
  return `${cents < 0 ? "-" : ""}¥${body}`;
}

/**
 * 判断当前报价是否满足盘口现有挂单（即可直接吃单成交）。
 * - 求代课（买方出价）：出价 >= 卖方要价 即可吃单
 * - 接代课（卖方要价）：要价 <= 买方出价 即可吃单
 */
export function canTakeSubstituteOrder(
  side: SubSide,
  priceCents: number,
  opposingBest: number | null,
): boolean {
  if (opposingBest === null || !Number.isFinite(priceCents)) return false;
  return side === "SEEK" ? priceCents >= opposingBest : priceCents <= opposingBest;
}
