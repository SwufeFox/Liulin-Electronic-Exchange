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
import { withdrawSubstituteQuote } from "../src/server/substitute.ts";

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

const BUYER_ID = "e2e-order-buyer";
const SELLER_ID = "e2e-order-seller";
const GOODS_ID = "e2e-order-goods";
const SUBSTITUTE_ID = "e2e-order-substitute";

const buyer = await prisma.user.upsert({
  where: { id: BUYER_ID },
  update: { username: "e2e_order_buyer", displayName: "E2E Order Buyer", role: "USER", status: "ACTIVE" },
  create: {
    id: BUYER_ID,
    username: "e2e_order_buyer",
    displayName: "E2E Order Buyer",
    passwordHash: "not-a-login-credential",
  },
});
const seller = await prisma.user.upsert({
  where: { id: SELLER_ID },
  update: { username: "e2e_order_seller", displayName: "E2E Order Seller", role: "USER", status: "ACTIVE" },
  create: {
    id: SELLER_ID,
    username: "e2e_order_seller",
    displayName: "E2E Order Seller",
    passwordHash: "not-a-login-credential",
  },
});

await prisma.order.deleteMany({
  where: {
    OR: [
      { buyerId: BUYER_ID },
      { sellerId: SELLER_ID },
      { postId: { in: [GOODS_ID, SUBSTITUTE_ID] } },
    ],
  },
});
const goodsSeq = (await prisma.post.aggregate({ _max: { seq: true } }))._max.seq;
const goodsPost = await prisma.post.upsert({
  where: { id: GOODS_ID },
  update: {
    slug: "e2e-orders-goods",
    kind: "GOODS",
    title: "E2E synthetic goods",
    summary: "Synthetic order regression fixture",
    authorId: SELLER_ID,
    status: "PUBLISHED",
    priceCents: 2500,
    stock: 50,
    salesCount: 0,
    goodsCondition: "GOOD",
    location: "Synthetic test location",
    shippingFeeCents: 850,
    tradeMethod: "BOTH",
  },
  create: {
    id: GOODS_ID,
    slug: "e2e-orders-goods",
    seq: (goodsSeq ?? 0) + 1,
    kind: "GOODS",
    title: "E2E synthetic goods",
    summary: "Synthetic order regression fixture",
    authorId: SELLER_ID,
    status: "PUBLISHED",
    priceCents: 2500,
    stock: 50,
    goodsCondition: "GOOD",
    location: "Synthetic test location",
    shippingFeeCents: 850,
    tradeMethod: "BOTH",
  },
});
const substituteSeq = (await prisma.post.aggregate({ _max: { seq: true } }))._max.seq;
const substitutePost = await prisma.post.upsert({
  where: { id: SUBSTITUTE_ID },
  update: {
    slug: "e2e-orders-substitute",
    kind: "SUBSTITUTE",
    title: "E2E synthetic substitute",
    summary: "Synthetic order regression fixture",
    authorId: SELLER_ID,
    status: "PUBLISHED",
    priceCents: 5000,
    stock: 20,
    salesCount: 0,
  },
  create: {
    id: SUBSTITUTE_ID,
    slug: "e2e-orders-substitute",
    seq: (substituteSeq ?? 0) + 1,
    kind: "SUBSTITUTE",
    title: "E2E synthetic substitute",
    summary: "Synthetic order regression fixture",
    authorId: SELLER_ID,
    status: "PUBLISHED",
    priceCents: 5000,
    stock: 20,
  },
});

async function goodsWithStock() {
  return prisma.post.findUniqueOrThrow({ where: { id: goodsPost.id } });
}

async function createGoodsOrderId(): Promise<string> {
  const result = await createOrderForUser({
    postId: goodsPost.id,
    buyerId: buyer.id,
    quantity: 1,
    deliveryType: "MEETUP",
  });
  if (!result.ok || !result.orderId) throw new Error(`Fixture order failed: ${result.ok ? "missing ID" : result.error}`);
  return result.orderId;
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
check(
  "自提订单不计入快递费",
  order?.totalCents === post.priceCents && order.shippingFeeCents === 0,
  `${order?.totalCents} 分 / 运费 ${order?.shippingFeeCents} 分`,
);

console.log("\n[1a] 交付方式与运费一致");
const expressStockBefore = (await goodsWithStock()).stock;
const expressCreated = await createOrderForUser({
  postId: post.id,
  buyerId: buyer.id,
  deliveryType: "EXPRESS",
});
check("快递订单创建成功", expressCreated.ok, expressCreated.ok ? expressCreated.orderId : expressCreated.error);
if (expressCreated.ok && expressCreated.orderId) {
  const expressOrder = await getOrderById(expressCreated.orderId);
  check(
    "快递订单包含挂牌运费",
    expressOrder?.deliveryType === "EXPRESS" &&
      expressOrder.shippingFeeCents === 850 &&
      expressOrder.totalCents === post.priceCents + 850,
    `${expressOrder?.totalCents} 分 / 运费 ${expressOrder?.shippingFeeCents} 分`,
  );
  const cancelled = await cancelOrder(expressCreated.orderId, buyer.id, "shipping fee check");
  check(
    "取消快递订单恢复库存",
    cancelled.ok && (await goodsWithStock()).stock === expressStockBefore,
  );
}

await prisma.post.update({ where: { id: post.id }, data: { tradeMethod: "MEETUP" } });
const unsupportedStockBefore = (await goodsWithStock()).stock;
const unsupportedExpress = await createOrderForUser({
  postId: post.id,
  buyerId: buyer.id,
  deliveryType: "EXPRESS",
});
check("服务端拒绝挂牌未开放的快递方式", !unsupportedExpress.ok);
check("拒绝不支持的方式时库存不变", (await goodsWithStock()).stock === unsupportedStockBefore);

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

const concurrentSalesBefore = (await prisma.post.findUniqueOrThrow({ where: { id: post.id } })).salesCount;
const concurrentResults = await Promise.all([
  completeOrder(orderId, buyer.id),
  completeOrder(orderId, seller.id),
]);
check("买卖双方并发确认都成功登记", concurrentResults.filter((result) => result.ok).length === 2);
check(
  "双方确认完成只增加一次成交数",
  (await prisma.post.findUniqueOrThrow({ where: { id: post.id } })).salesCount ===
    concurrentSalesBefore + 1,
);
console.log("\n[5] 双方确认完成 + 评价");
order = await getOrderById(orderId);
check("状态在双方确认后变为已完成", order?.status === "COMPLETED", order?.status);
check("双方确认时间都已记录", Boolean(order?.buyerCompletedAt && order?.sellerCompletedAt));
check("已确认的一方不能重复确认", !(await completeOrder(orderId, buyer.id)).ok);
check("成交数没有重复增加", (await prisma.post.findUniqueOrThrow({ where: { id: post.id } })).salesCount === concurrentSalesBefore + 1);

check("买家评价成功", (await submitReview(orderId, buyer.id, 5, "验收：交易顺利。")).ok);
check("重复评价被拒绝", !(await submitReview(orderId, buyer.id, 4, "重复")).ok);
check("卖家不能替买家评价", !(await submitReview(orderId, seller.id, 5, "越权评价")).ok);
order = await getOrderById(orderId);
check("评价已入库", order?.review?.rating === 5);

console.log("\n[5a] 并发状态冲突与库存不变量");
let transitionOrderId = await createGoodsOrderId();
const transitionStock = (await goodsWithStock()).stock;
let transitionResults = await Promise.all([
  acceptOrderForSeller(transitionOrderId, seller.id),
  acceptOrderForSeller(transitionOrderId, seller.id),
]);
check("并发重复接单只有一次成功", transitionResults.filter((result) => result.ok).length === 1);
check("重复接单后为交易中且库存未回补", (await getOrderById(transitionOrderId))?.status === "ACCEPTED" && (await goodsWithStock()).stock === transitionStock);
check("接受后只能由参与者完成", !(await completeOrder(transitionOrderId, "unrelated-e2e-user")).ok);
check("第一方完成确认成功登记", (await completeOrder(transitionOrderId, seller.id)).ok);
const transitionOrder = await getOrderById(transitionOrderId);
check("只有一方确认时仍是交易中", transitionOrder?.status === "ACCEPTED");
check("第二方看到待自己确认", Boolean(transitionOrder?.sellerCompletedAt) && !transitionOrder?.buyerCompletedAt);
check("仅一方确认时不能评价", !(await submitReview(transitionOrderId, buyer.id, 5, "未完成")).ok);
check("第一方不能重复确认", !(await completeOrder(transitionOrderId, seller.id)).ok);
check("第二方确认后才完成", (await completeOrder(transitionOrderId, buyer.id)).ok && (await getOrderById(transitionOrderId))?.status === "COMPLETED");

const acceptCancelStock = (await goodsWithStock()).stock;
transitionOrderId = await createGoodsOrderId();
transitionResults = await Promise.all([
  acceptOrderForSeller(transitionOrderId, seller.id),
  cancelOrder(transitionOrderId, buyer.id, "accept-cancel race"),
]);
const acceptCancelOrder = await getOrderById(transitionOrderId);
const acceptCancelFinalStock = (await goodsWithStock()).stock;
check("接单与取消冲突只有一个胜出", transitionResults.filter((result) => result.ok).length === 1);
check("接单取消冲突只产生合法终态", acceptCancelOrder?.status === "ACCEPTED" || acceptCancelOrder?.status === "CANCELLED");
check(
  "接单取消冲突的库存与终态一致",
  acceptCancelOrder?.status === "CANCELLED"
    ? acceptCancelFinalStock === acceptCancelStock
    : acceptCancelOrder?.status === "ACCEPTED" && acceptCancelFinalStock === acceptCancelStock - 1,
);
if (acceptCancelOrder?.status === "ACCEPTED") {
  check("接单冲突胜出后首方确认登记", (await completeOrder(transitionOrderId, buyer.id)).ok);
  check("首方确认后仍等待对方", (await getOrderById(transitionOrderId))?.status === "ACCEPTED");
  check("另一方确认后订单完成", (await completeOrder(transitionOrderId, seller.id)).ok && (await getOrderById(transitionOrderId))?.status === "COMPLETED");
}

const doubleCancelStock = (await goodsWithStock()).stock;
transitionOrderId = await createGoodsOrderId();
transitionResults = await Promise.all([
  cancelOrder(transitionOrderId, buyer.id, "repeat cancel"),
  cancelOrder(transitionOrderId, buyer.id, "repeat cancel"),
]);
check("重复并发取消只成功一次", transitionResults.filter((result) => result.ok).length === 1);
check("重复取消后库存恰好回补", (await goodsWithStock()).stock === doubleCancelStock);
check("取消后的陈旧接单请求被拒绝", !(await acceptOrderForSeller(transitionOrderId, seller.id)).ok);
check("取消后的重复取消被拒绝", !(await cancelOrder(transitionOrderId, seller.id)).ok);

const completeCancelStock = (await goodsWithStock()).stock;
const completeCancelSales = (await goodsWithStock()).salesCount;
transitionOrderId = await createGoodsOrderId();
check("完成确认测试前卖家接单", (await acceptOrderForSeller(transitionOrderId, seller.id)).ok);
transitionResults = await Promise.all([
  completeOrder(transitionOrderId, buyer.id),
  cancelOrder(transitionOrderId, seller.id, "complete-cancel race"),
]);
check("交易中只能登记完成确认，不能取消", transitionResults.filter((result) => result.ok).length === 1);
check("单方确认后仍处于交易中", (await getOrderById(transitionOrderId))?.status === "ACCEPTED");
check("首方确认不回补库存", (await goodsWithStock()).stock === completeCancelStock - 1);
check("首方确认不增加成交数", (await goodsWithStock()).salesCount === completeCancelSales);
check("另一方确认后才完成", (await completeOrder(transitionOrderId, seller.id)).ok && (await getOrderById(transitionOrderId))?.status === "COMPLETED");
check("双方确认后库存仍正确", (await goodsWithStock()).stock === completeCancelStock - 1);
check("双方确认后成交数只增加一次", (await goodsWithStock()).salesCount === completeCancelSales + 1);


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
  "已取消订单不能继续留言",
  !(await sendOrderMessage(cancelOrderId, buyer.id, "还在吗")).ok,
);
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
check("订单全部完成或取消后无待确认订单", pendingForSeller === 0, `${pendingForSeller} 条`);

console.log("\n[8] 代课报价下单（独立市场，共用订单流程）");
const subQuote = await prisma.post.findUniqueOrThrow({ where: { id: substitutePost.id } });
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
const withdrawalResults = await Promise.all([
  withdrawSubstituteQuote(subQuote.id, seller.id),
  withdrawSubstituteQuote(subQuote.id, seller.id),
]);
check("并发下架报价只允许一次状态转换", withdrawalResults.filter((result) => result.ok).length === 1);
const withdrawnQuote = await prisma.post.findUniqueOrThrow({
  where: { id: subQuote.id },
  select: { status: true },
});
check("下架报价保持终态", withdrawnQuote.status === "REMOVED", withdrawnQuote.status);

await prisma.$disconnect();
console.log(failures === 0 ? "\n订单流程验收全部通过 ✅" : `\n订单流程验收存在 ${failures} 项失败 ❌`);
if (failures > 0) process.exitCode = 1;
