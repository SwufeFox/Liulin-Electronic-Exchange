import { prisma } from "@/lib/db";

export type HeaderAttention = {
  /** 需要当前用户动手的订单：确认、完成、评价，或轮到回复对方。 */
  orders: number;
  /** 代课待办：已匹配的委派记录，以及需要当前用户动手的代课订单。 */
  substitutes: number;
  /** 待处理举报（仅工作人员）。 */
  moderation: number;
};

/**
 * 汇总当前用户真正可以处理的事项。
 * 对方正在等待的状态不计入，避免出现永远消不掉的提示点。
 *
 * 四个计数合并为一条语句：顶栏在每次服务端渲染都会调用，省下的
 * D1 往返比本地 SQLite 更值钱。
 */
export async function getHeaderAttention(userId: string, staff: boolean): Promise<HeaderAttention> {
  const rows = await prisma.$queryRaw<Array<{
    orders: number | bigint;
    substituteOrders: number | bigint;
    matched: number | bigint;
    moderation: number | bigint;
  }>>`
    SELECT
      attention.orders,
      attention.substitutes AS substituteOrders,
      (
        SELECT COUNT(*) FROM "SubstituteOrder"
        WHERE status = 'MATCHED' AND ("publisherId" = ${userId} OR "takerId" = ${userId})
      ) AS matched,
      (
        SELECT COUNT(*) FROM "Report" WHERE status = 'OPEN' AND ${staff ? 1 : 0} = 1
      ) AS moderation
    FROM (
      SELECT COUNT(*) AS orders,
             COALESCE(SUM(CASE WHEN o.kind = 'SUBSTITUTE' THEN 1 ELSE 0 END), 0) AS substitutes
      FROM "Order" o
      WHERE (o."buyerId" = ${userId} OR o."sellerId" = ${userId})
        AND (
          (o.status = 'ACCEPTED' AND (
            (o."buyerId" = ${userId} AND o."buyerCompletedAt" IS NULL)
            OR (o."sellerId" = ${userId} AND o."sellerCompletedAt" IS NULL)
          ))
          OR (o.status = 'PENDING' AND o."sellerId" = ${userId})
          OR (o.status = 'COMPLETED' AND o."buyerId" = ${userId}
              AND NOT EXISTS (SELECT 1 FROM "Review" r WHERE r."orderId" = o.id))
          OR (o.status IN ('PENDING', 'ACCEPTED') AND (
              SELECT m."senderId" FROM "OrderMessage" m WHERE m."orderId" = o.id
              ORDER BY m."createdAt" DESC LIMIT 1
          ) <> ${userId})
        )
    ) AS attention
  `;

  const row = rows[0];
  return {
    orders: Number(row?.orders ?? 0),
    substitutes: Number(row?.matched ?? 0) + Number(row?.substituteOrders ?? 0),
    moderation: Number(row?.moderation ?? 0),
  };
}
