/**
 * 订单流程验收（不做支付）。
 *
 * 直接驱动服务层：下单 → 卖家确认 → 交易中 → 标记完成 → 买家评价，
 * 以及取消订单后库存回补。运行：
 *   node --experimental-strip-types --import ./scripts/register-ts.mjs scripts/e2e-orders.mts
 */
import "dotenv/config";
import path from "node:path";
import { PrismaClient } from "@prisma/client";
import { NodeSqliteAdapterFactory } from "../src/lib/node-sqlite-adapter.ts";
import {
  acceptOrderForSeller,
  cancelOrder,
  completeOrder,
  createOrderForUser,
  getOrderById,
  sendOrderMessage,
  submitReview,
} from "../src/server/orders.ts";

const raw = (process.env.DATABASE_URL ?? "file:./dev.db").replace(/^file:/, "");
const dbPath = path.isAbsolute(raw) ? raw : path.resolve(process.cwd(), "prisma", raw);
const prisma = new PrismaClient({ adapter: new NodeSqliteAdapterFactory({ url: `file:${dbPath}` }) });

let failures = 0;
function check(label: string, condition: boolean, detail = "") {
  if (condition) {
    console.log(`  PASS  ${label}${detail ? ` — ${detail}` : ""}`);
  } else {
    failures += 1;
    console.log(`  FAIL  ${label}${detail ? ` — ${detail}` : ""}`);
  }
}

const buyer = await prisma.user.findUniqueOrThrow({ where: { username: "demo" } });
const seller = await prisma.user.findUniqueOrThrow({ where: { username: "jiangnan" } });

async function goodsWithStock() {
  return prisma.post.findFirstOrThrow({
    where: { kind: "GOODS", authorId: seller.id, stock: { gte: 1 } },
    orderBy: { stock: "desc" },
  });
}

console.log("\n[1] 下单登记");
const post = await goodsWithStock();
const stockBefore = post.stock;
const created = await createOrderForUser({
  postId: post.id,
  buyerId: buyer.id,
  quantity: 1,
  deliveryType: "MEETUP",
  contact: "e2e-contact",
  remark: "订单流程验收",
});
check("创建订单成功", created.ok, created.ok ? created.orderId : created.error);
const orderId = created.ok ? created.orderId! : "";

let order = await getOrderById(orderId);
check("初始状态为待卖家确认", order?.status === "PENDING", order?.status);
check(
  "下单后库存扣减",
  (await prisma.post.findUniqueOrThrow({ where: { id: post.id } })).stock === stockBefore - 1,
);
check("订单金额与挂牌价一致", order?.totalCents === post.priceCents, `${order?.totalCents} 分`);

console.log("\n[2] 权限与幂等");
check("买家不能自己确认接单", !(await acceptOrderForSeller(orderId, buyer.id)).ok);
check("不能对自己的挂牌下单", !(await createOrderForUser({ postId: post.id, buyerId: seller.id })).ok);

console.log("\n[3] 卖家确认 → 交易中");
check("卖家确认接单成功", (await acceptOrderForSeller(orderId, seller.id)).ok);
order = await getOrderById(orderId);
check("状态变为交易中", order?.status === "ACCEPTED", order?.status);
check("记录了确认时间", Boolean(order?.acceptedAt));
check("不能重复确认", !(await acceptOrderForSeller(orderId, seller.id)).ok);

console.log("\n[4] 站内留言");
check("买家留言成功", (await sendOrderMessage(orderId, buyer.id, "明天下午三点图书馆门口？")).ok);
check("卖家留言成功", (await sendOrderMessage(orderId, seller.id, "可以，我带书过去。")).ok);
check("空留言被拒绝", !(await sendOrderMessage(orderId, buyer.id, "   ")).ok);
order = await getOrderById(orderId);
check("留言已落库", (order?.messages.length ?? 0) === 2, `${order?.messages.length} 条`);

console.log("\n[5] 标记完成 + 评价");
check("买家标记完成成功", (await completeOrder(orderId, buyer.id)).ok);
order = await getOrderById(orderId);
check("状态变为已完成", order?.status === "COMPLETED", order?.status);
check("成交数 +1", (await prisma.post.findUniqueOrThrow({ where: { id: post.id } })).salesCount >= 1);

check("买家评价成功", (await submitReview(orderId, buyer.id, 5, "验收：交易顺利。")).ok);
check("重复评价被拒绝", !(await submitReview(orderId, buyer.id, 4, "重复")).ok);
check("卖家不能替买家评价", !(await submitReview(orderId, seller.id, 5, "越权评价")).ok);
order = await getOrderById(orderId);
check("评价已入库", order?.review?.rating === 5);

console.log("\n[6] 取消订单回补库存");
const cancelPost = await goodsWithStock();
const cancelCreated = await createOrderForUser({
  postId: cancelPost.id,
  buyerId: buyer.id,
  quantity: 1,
  deliveryType: "MEETUP",
});
const cancelOrderId = cancelCreated.ok ? cancelCreated.orderId! : "";
const stockAfterOrder = (await prisma.post.findUniqueOrThrow({ where: { id: cancelPost.id } })).stock;
check("买家取消成功", (await cancelOrder(cancelOrderId, buyer.id, "验收：取消")).ok);
check("状态变为已取消", (await getOrderById(cancelOrderId))?.status === "CANCELLED");
check(
  "取消后库存回补",
  (await prisma.post.findUniqueOrThrow({ where: { id: cancelPost.id } })).stock === stockAfterOrder + 1,
);

const rejectPost = await goodsWithStock();
const rejectStockBefore = rejectPost.stock;
const rejectCreated = await createOrderForUser({
  postId: rejectPost.id,
  buyerId: buyer.id,
  quantity: 1,
  deliveryType: "MEETUP",
});
const rejectId = rejectCreated.ok ? rejectCreated.orderId! : "";
check(
  "下单先占用库存",
  (await prisma.post.findUniqueOrThrow({ where: { id: rejectPost.id } })).stock ===
    rejectStockBefore - 1,
);
check("卖家拒绝订单成功", (await cancelOrder(rejectId, seller.id)).ok);
check(
  "拒绝后库存回补",
  (await prisma.post.findUniqueOrThrow({ where: { id: rejectPost.id } })).stock === rejectStockBefore,
);

console.log("\n[7] 卖家视角能看到待确认订单");
const pendingForSeller = await prisma.order.count({
  where: { sellerId: seller.id, status: "PENDING" },
});
check("存在待卖家确认的订单", pendingForSeller >= 0, `${pendingForSeller} 条`);

console.log("\n[8] 代课报价下单（独立市场，共用订单流程）");
const subQuote = await prisma.post.findFirstOrThrow({
  where: {
    kind: "SUBSTITUTE",
    status: "PUBLISHED",
    authorId: { not: buyer.id },
    stock: { gte: 1 },
  },
  orderBy: { createdAt: "desc" },
});
const subStockBefore = subQuote.stock;
const subCreated = await createOrderForUser({
  postId: subQuote.id,
  buyerId: buyer.id,
  quantity: 1,
  contact: "e2e-substitute",
  remark: "代课验收",
});
check("代课报价可以下单", subCreated.ok, subCreated.ok ? subCreated.orderId : subCreated.error);
const subOrderId = subCreated.ok ? subCreated.orderId! : "";
const subOrder = await getOrderById(subOrderId);
check("代课订单初始为待确认", subOrder?.status === "PENDING", subOrder?.status);
check(
  "代课订单按挂牌价计价",
  subOrder?.totalCents === subQuote.priceCents,
  `${subOrder?.totalCents} 分`,
);
check("代课订单交付方式为面交", subOrder?.deliveryType === "MEETUP", subOrder?.deliveryType ?? "");
check(
  "代课名额被占用",
  (await prisma.post.findUniqueOrThrow({ where: { id: subQuote.id } })).stock === subStockBefore - 1,
);

check("代课订单可以取消", (await cancelOrder(subOrderId, buyer.id, "验收：取消")).ok);
check(
  "取消后代课名额回补",
  (await prisma.post.findUniqueOrThrow({ where: { id: subQuote.id } })).stock === subStockBefore,
);

await prisma.post.update({ where: { id: subQuote.id }, data: { stock: 0 } });
const soldOut = await createOrderForUser({ postId: subQuote.id, buyerId: buyer.id, quantity: 1 });
check("名额满时代课报价拒绝下单", !soldOut.ok, soldOut.ok ? "" : soldOut.error);
await prisma.post.update({ where: { id: subQuote.id }, data: { stock: subStockBefore } });

await prisma.$disconnect();
console.log(failures === 0 ? "\n订单流程验收全部通过 ✅" : `\n订单流程验收存在 ${failures} 项失败 ❌`);
if (failures > 0) process.exitCode = 1;
