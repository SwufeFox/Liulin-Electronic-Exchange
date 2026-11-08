import { Prisma } from "@prisma/client";
import { randomUUID } from "node:crypto";
import { prisma, runAtomicSqlBatch } from "../lib/db";
import { shortId, slugify } from "../lib/slug";
import {
  SUBSTITUTE_KIND,
  addSubstituteDays,
  findSubstituteSlot,
  isValidSubstituteDate,
  substituteDateKey,
  getSubstituteSlots,
  substituteSpreadCents,
  type SubSide,
  type SubstituteSlot,
} from "../lib/substitute";

/** 行情盘一行报价的字段。 */
export type SubstituteQuote = {
  id: string;
  slug: string;
  seq: number;
  side: SubSide;
  slot: SubstituteSlot;
  priceCents: number;
  periods: number;
  stock: number;
  salesCount: number;
  title: string;
  summary: string;
  body: string | null;
  contact: string | null;
  date: string;
  createdAt: Date;
  author: {
    id: string;
    username: string;
    displayName: string;
    avatarUrl: string | null;
    contribution: number;
  };
};

export type SubstituteSideBook = {
  /** 最优价：求代课取最高出价，接代课取最低要价。没有挂单时为 null。 */
  best: number | null;
  /** 在场笔数 */
  count: number;
  /** 已成交笔数 */
  volume: number;
  /** 剩余名额合计 */
  open: number;
  quotes: SubstituteQuote[];
};

export type SubstituteBookRow = {
  slot: SubstituteSlot;
  seek: SubstituteSideBook;
  take: SubstituteSideBook;
  /** 求代课出价 - 接代课要价。正值表示存在可成交区间。 */
  spreadCents: number | null;
  midCents: number | null;
  /** 当日最近一笔成交价 */
  lastCents: number | null;
};

export type SubstituteBook = {
  date: string;
  rows: SubstituteBookRow[];
  totals: {
    seek: number;
    take: number;
    volume: number;
    tradable: number;
    quotedSlots: number;
  };
};

const quoteSelect = {
  id: true,
  slug: true,
  seq: true,
  title: true,
  summary: true,
  body: true,
  contact: true,
  priceCents: true,
  stock: true,
  salesCount: true,
  subSide: true,
  subSlotId: true,
  subDate: true,
  subPeriods: true,
  createdAt: true,
  author: {
    select: {
      id: true,
      username: true,
      displayName: true,
      avatarUrl: true,
      contribution: true,
    },
  },
} as const;

type RawQuote = {
  id: string;
  slug: string;
  seq: number;
  title: string;
  summary: string;
  body: string | null;
  contact: string | null;
  priceCents: number;
  stock: number;
  salesCount: number;
  subSide: string | null;
  subSlotId: string | null;
  subDate: string | null;
  subPeriods: number | null;
  createdAt: Date;
  author: SubstituteQuote["author"];
};

function toQuote(row: RawQuote): SubstituteQuote | null {
  const slot = findSubstituteSlot(row.subSlotId);
  if (!slot) return null;
  const side: SubSide = row.subSide === "TAKE" ? "TAKE" : "SEEK";
  return {
    id: row.id,
    slug: row.slug,
    seq: row.seq,
    side,
    slot,
    priceCents: row.priceCents,
    periods: row.subPeriods ?? slot.periods,
    stock: row.stock,
    salesCount: row.salesCount,
    title: row.title,
    summary: row.summary,
    body: row.body,
    contact: row.contact,
    date: row.subDate ?? "",
    createdAt: row.createdAt,
    author: row.author,
  };
}

export const SUBSTITUTE_CARD_LIMIT = 100;

async function loadQuotes(date: string): Promise<SubstituteQuote[]> {
  const rows = await prisma.post.findMany({
    where: {
      kind: SUBSTITUTE_KIND, status: "PUBLISHED", subDate: date,
      subSlotId: { in: getSubstituteSlots().map((slot) => slot.id) },
    },
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    take: SUBSTITUTE_CARD_LIMIT,
    select: quoteSelect,
  });
  return rows.map(toQuote).filter((quote): quote is SubstituteQuote => quote !== null);
}

function emptySide(): SubstituteSideBook {
  return { best: null, count: 0, volume: 0, open: 0, quotes: [] };
}

/** 统计覆盖当日全部有效报价；卡片只展示最新的一批，不能用于推算行情。 */
export async function getSubstituteBook(date: string): Promise<SubstituteBook> {
  const slots = getSubstituteSlots();
  const where = {
    kind: SUBSTITUTE_KIND, status: "PUBLISHED", subDate: date,
    subSlotId: { in: slots.map((slot) => slot.id) },
  };
  const [quotes, groups, lastTrades] = await Promise.all([
    loadQuotes(date),
    prisma.post.groupBy({
      by: ["subSlotId", "subSide"], where,
      _count: { _all: true },
      _sum: { stock: true, salesCount: true },
      _min: { priceCents: true }, _max: { priceCents: true },
    }),
    // 每个时段取最近一条有成交的报价价格；窗口函数一次查完，避免 15 次 D1 往返。
    prisma.$queryRaw<Array<{ subSlotId: string; priceCents: number | bigint }>>`
      SELECT "subSlotId", "priceCents" FROM (
        SELECT "subSlotId", "priceCents",
          ROW_NUMBER() OVER (PARTITION BY "subSlotId" ORDER BY "createdAt" DESC, "id" DESC) AS rn
        FROM "Post"
        WHERE kind = ${SUBSTITUTE_KIND} AND status = 'PUBLISHED' AND "subDate" = ${date}
          AND "salesCount" > 0 AND "subSlotId" IN (${Prisma.join(slots.map((slot) => slot.id))})
      ) WHERE rn = 1
    `,
  ]);
  const lastPrices = new Map(lastTrades.map((trade) => [trade.subSlotId, Number(trade.priceCents)]));
  const rows: SubstituteBookRow[] = slots.map((slot) => {
    const seek = emptySide();
    const take = emptySide();
    for (const group of groups) {
      if (group.subSlotId !== slot.id) continue;
      const side = group.subSide === "TAKE" ? take : seek;
      const price = group.subSide === "TAKE" ? group._min.priceCents : group._max.priceCents;
      if (price !== null) {
        side.best = side.best === null ? price
          : group.subSide === "TAKE" ? Math.min(side.best, price) : Math.max(side.best, price);
      }
      side.count += group._count._all;
      side.volume += group._sum.salesCount ?? 0;
      side.open += group._sum.stock ?? 0;
    }
    seek.quotes = quotes.filter((quote) => quote.slot.id === slot.id && quote.side === "SEEK");
    take.quotes = quotes.filter((quote) => quote.slot.id === slot.id && quote.side === "TAKE");
    return {
      slot, seek, take,
      spreadCents: substituteSpreadCents(seek.best, take.best),
      midCents: seek.best !== null && take.best !== null ? Math.round((seek.best + take.best) / 2) : null,
      lastCents: lastPrices.get(slot.id) ?? null,
    };
  });
  return {
    date, rows,
    totals: {
      seek: rows.reduce((sum, row) => sum + row.seek.count, 0),
      take: rows.reduce((sum, row) => sum + row.take.count, 0),
      volume: rows.reduce((sum, row) => sum + row.seek.volume + row.take.volume, 0),
      tradable: rows.filter((row) => row.spreadCents !== null && row.spreadCents >= 0).length,
      quotedSlots: rows.filter((row) => row.seek.count + row.take.count > 0).length,
    },
  };
}

/** 代课指数按全部有效报价聚合，成交优先加权，无成交时使用挂单均价。 */
export async function getSubstituteIndex(date: string) {
  const rows = await prisma.$queryRaw<Array<{
    subDate: string; sample: number | bigint; tradedWeight: number | bigint;
    tradedTotal: number | bigint; priceTotal: number | bigint;
  }>>`
    SELECT "subDate", COUNT(*) AS sample,
      SUM(CASE WHEN "salesCount" > 0 THEN "salesCount" ELSE 0 END) AS tradedWeight,
      SUM(CASE WHEN "salesCount" > 0 THEN "priceCents" * "salesCount" ELSE 0 END) AS tradedTotal,
      SUM("priceCents") AS priceTotal
    FROM "Post"
    WHERE kind = ${SUBSTITUTE_KIND} AND status = 'PUBLISHED'
      AND "subDate" IN (${date}, ${addSubstituteDays(date, -1)})
      AND "subSlotId" IN (${Prisma.join(getSubstituteSlots().map((slot) => slot.id))})
    GROUP BY "subDate"
  `;
  const weighted = (day: string) => {
    const row = rows.find((item) => item.subDate === day);
    if (!row) return null;
    const weight = Number(row.tradedWeight);
    return Math.round(weight > 0 ? Number(row.tradedTotal) / weight : Number(row.priceTotal) / Number(row.sample));
  };
  const value = weighted(date);
  const base = weighted(addSubstituteDays(date, -1));
  const changePct = value !== null && base !== null && base > 0
    ? Number((((value - base) / base) * 100).toFixed(2)) : null;
  return { value, changePct, sample: Number(rows.find((row) => row.subDate === date)?.sample ?? 0) };
}

export type SubstituteQuoteInput = {
  authorId: string;
  side: SubSide;
  slotId: string;
  date: string;
  priceCents: number;
  stock: number;
  title?: string;
  summary?: string;
  body?: string;
  contact?: string;
};

/** 发布一条代课报价。挂牌编号与市集共用同一套自增序列。 */
export async function createSubstituteQuote(
  input: SubstituteQuoteInput,
): Promise<{ ok: true; slug: string } | { ok: false; error: string }> {
  if (!isValidSubstituteDate(input.date) || input.date < substituteDateKey(new Date())) {
    return { ok: false, error: "请选择今天或之后的有效交易日期。" };
  }
  const slot = findSubstituteSlot(input.slotId);
  if (!slot) return { ok: false, error: "请选择一个有效的代课时段。" };

  const title = input.title?.trim() || `${input.date} ${slot.label} 代课`;
  const slug = `${slugify(title) || "daike"}-${shortId()}`;

  try {
    const now = new Date().toISOString();
    const result = await runAtomicSqlBatch([
      {
        sql: `INSERT INTO "Post" (
                "id", "slug", "seq", "kind", "title", "summary", "body", "authorId",
                "priceCents", "contact", "stock", "subSide", "subSlotId", "subDate",
                "subPeriods", "createdAt", "updatedAt"
              )
              SELECT ?, ?, COALESCE(MAX("seq"), 0) + 1, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?
              FROM "Post"`,
        params: [
          randomUUID(),
          slug,
          SUBSTITUTE_KIND,
          title,
          input.summary?.trim() || `${slot.label} · ${slot.periods} 节`,
          input.body?.trim() || null,
          input.authorId,
          Math.max(0, Math.round(input.priceCents)),
          input.contact?.trim() || null,
          Math.max(1, Math.min(99, Math.round(input.stock))),
          input.side,
          slot.id,
          input.date,
          slot.periods,
          now,
          now,
        ],
      },
    ]);
    if (result[0] !== 1) throw new Error("SUBSTITUTE_QUOTE_NOT_CREATED");
    return { ok: true, slug };
  } catch (error) {
    console.error("[createSubstituteQuote]", error);
    return { ok: false, error: "发布失败，请稍后再试。" };
  }
}

/** 下架自己的报价。 */
export async function withdrawSubstituteQuote(
  postId: string,
  authorId: string,
): Promise<{ ok: true } | { ok: false; error: string }> {
  const updated = await prisma.post.updateMany({
    where: { id: postId, authorId, kind: SUBSTITUTE_KIND, status: "PUBLISHED" },
    data: { status: "REMOVED" },
  });
  if (updated.count === 0) return { ok: false, error: "没有找到这条报价。" };
  return { ok: true };
}

/** 当前用户在某个交易日的挂单。 */
export async function listSubstituteQuotesByAuthor(authorId: string, date: string) {
  const rows = await prisma.post.findMany({
    where: { kind: SUBSTITUTE_KIND, status: "PUBLISHED", authorId, subDate: date },
    orderBy: { createdAt: "desc" },
    select: quoteSelect,
  });
  return rows.map(toQuote).filter((quote): quote is SubstituteQuote => quote !== null);
}

/** 首页/动态流只需要最近几条报价，不必跑整盘统计。 */
export async function listRecentSubstituteQuotes(date: string, limit = 16) {
  const rows = await prisma.post.findMany({
    where: {
      kind: SUBSTITUTE_KIND,
      status: "PUBLISHED",
      subDate: date,
      subSlotId: { in: getSubstituteSlots().map((slot) => slot.id) },
    },
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    take: Math.max(1, Math.min(limit, SUBSTITUTE_CARD_LIMIT)),
    select: quoteSelect,
  });
  return rows.map(toQuote).filter((quote): quote is SubstituteQuote => quote !== null);
}
