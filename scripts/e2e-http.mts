/**
 * 生产模式 HTTP 端到端验收。
 *
 * 前置：npm run db:reset && npm run build && npm run start -- -p 3210
 * 运行：E2E_BASE_URL=http://127.0.0.1:3210 npm run e2e
 *
 * 覆盖：市集统一信息流、类型筛选、旧链接兼容、详情页、登录态订单、搜索与 SEO。
 */
import "dotenv/config";
import { createHash } from "node:crypto";
import path from "node:path";
import { PrismaClient } from "@prisma/client";
import { NodeSqliteAdapterFactory } from "../src/lib/node-sqlite-adapter.ts";

const BASE = process.env.E2E_BASE_URL ?? "http://127.0.0.1:3210";
const databaseUrl = process.env.DATABASE_URL ?? "file:./dev.db";
const rawDbPath = databaseUrl.replace(/^file:/, "");
const dbPath = path.isAbsolute(rawDbPath)
  ? rawDbPath
  : path.resolve(process.cwd(), "prisma", rawDbPath);
const authSecret = process.env.AUTH_SECRET ?? "lee-insecure-dev-secret";

let failures = 0;

function check(label: string, condition: boolean, detail = "") {
  if (condition) {
    console.log(`  PASS  ${label}${detail ? ` — ${detail}` : ""}`);
  } else {
    failures += 1;
    console.log(`  FAIL  ${label}${detail ? ` — ${detail}` : ""}`);
  }
}

async function get(path: string, cookie?: string) {
  const response = await fetch(`${BASE}${path}`, {
    redirect: "manual",
    headers: cookie ? { cookie } : {},
  });
  const body = await response.text();
  return { status: response.status, location: response.headers.get("location"), body };
}

function hashToken(token: string) {
  return createHash("sha256").update(`${token}:${authSecret}`).digest("hex");
}

/** App Router 的 redirect() 在文档请求里表现为 200 + meta refresh，所以两处都要认。 */
function redirectTarget(result: { status: number; location: string | null; body: string }) {
  if (result.status === 307 || result.status === 308) return result.location ?? "";
  const match = result.body.match(/http-equiv="refresh"\s+content="\d+;url=([^"]+)"/i);
  return match ? match[1]!.replace(/&amp;/g, "&") : "";
}

function isRedirect(result: { status: number; location: string | null; body: string }) {
  return redirectTarget(result) !== "";
}

async function main() {
  const adapter = new NodeSqliteAdapterFactory({ url: `file:${dbPath}` });
  const prisma = new PrismaClient({ adapter });

  const demo = await prisma.user.findUniqueOrThrow({ where: { username: "demo" } });
  const rawToken = createHash("sha256").update(`e2e-${Date.now()}`).digest("hex");
  await prisma.session.create({
    data: {
      token: hashToken(rawToken),
      userId: demo.id,
      userAgent: "e2e-http",
      expiresAt: new Date(Date.now() + 60 * 60 * 1000),
    },
  });
  const cookie = `lee_session=${rawToken}`;

  const goodsPost = await prisma.post.findFirstOrThrow({
    where: { kind: "GOODS", status: "PUBLISHED" },
    orderBy: { createdAt: "desc" },
  });
  const resourcePost = await prisma.post.findFirstOrThrow({
    where: { kind: "RESOURCE", status: "PUBLISHED" },
  });
  const wantedPost = await prisma.post.findFirstOrThrow({
    where: { kind: "WANTED", status: "PUBLISHED" },
  });
  const demoOrders = await prisma.order.findMany({
    where: { OR: [{ buyerId: demo.id }, { sellerId: demo.id }] },
    select: { id: true, orderNo: true, buyerId: true, sellerId: true },
  });

  console.log("\n[1] 首页与登录后的市集");
  const home = await get("/");
  check(
    "公开首页返回 200",
    home.status === 200 && home.body.includes("柳林市场"),
    `status=${home.status}`,
  );

  const market = await get("/market", cookie);
  check("登录后 GET /market 返回 200", market.status === 200, `status=${market.status}`);
  check(
    "市集包含当前分类筛选",
    ["全部挂牌", "学习资料", "校园闲置", "求购大厅", "经验分享"].every((label) =>
      market.body.includes(label),
    ),
  );
  check(
    "市集提供可访问搜索表单",
    market.body.includes('role="search"') &&
      market.body.includes('aria-label="搜索市场"') &&
      market.body.includes('name="q"'),
  );
  check("市集不再展示课程快捷入口", !market.body.includes("热门课程") && !market.body.includes('href="/courses"'));
  check("挂牌计数不再像动态提醒", !market.body.includes("条新信息"));

  const resourceFilterPage = await get("/market?kind=RESOURCE", cookie);
  check(
    "资料筛选展示二级分类",
    resourceFilterPage.status === 200 && resourceFilterPage.body.includes("考试复习"),
  );

  console.log("\n[2] 类型筛选是同一个列表的维度");
  for (const [kind, marker] of [
    ["RESOURCE", resourcePost.title],
    ["GOODS", goodsPost.title],
    ["WANTED", wantedPost.title],
  ] as const) {
    const filtered = await get(`/market?kind=${kind}`, cookie);
    check(`GET /market?kind=${kind} 返回 200`, filtered.status === 200, `status=${filtered.status}`);
    check(`筛选结果包含该类挂牌`, filtered.body.includes(marker));
  }

  const goodsOnly = await get("/market?kind=GOODS", cookie);
  check("实物筛选不混入资料挂牌", !goodsOnly.body.includes(resourcePost.title));

  const sorted = await get("/market?sort=downloads", cookie);
  check("排序参数可切换", sorted.status === 200 && sorted.body.includes("成交量"));

  const searched = await get(`/market?q=${encodeURIComponent("计算器")}`, cookie);
  check("市集内搜索命中实物", searched.body.includes("计算器"));

  console.log("\n[3] 已合并的旧路由全部移除");
  for (const path of ["/resources", "/goods", "/wanted", "/experience", "/search"]) {
    const result = await get(path);
    check(`GET ${path} 已下线（404）`, result.status === 404, `status=${result.status}`);
  }

  console.log("\n[4] 详情页：所有类型共用 /post/[slug]");
  const goodsDetail = await get(`/post/${encodeURIComponent(goodsPost.slug)}`);
  check("实物详情返回 200", goodsDetail.status === 200, `status=${goodsDetail.status}`);
  check("商品详情渲染成色与库存", goodsDetail.body.includes("成色") && goodsDetail.body.includes("库存"));
  check("商品详情含下单入口", goodsDetail.body.includes("/orders/new?postId="));
  check(
    "实物 canonical 指向 /post/[slug]",
    goodsDetail.body.includes(`/post/${encodeURIComponent(goodsPost.slug)}`) ||
      goodsDetail.body.includes(`/post/${goodsPost.slug}`),
  );

  const resourceDetail = await get(`/post/${encodeURIComponent(resourcePost.slug)}`);
  check("资料详情返回 200", resourceDetail.status === 200);
  check("资料详情含授权声明", resourceDetail.body.includes("授权声明"));

  const wantedDetail = await get(`/post/${encodeURIComponent(wantedPost.slug)}`);
  check("求资料详情返回 200", wantedDetail.status === 200);

  check("详情页不再有 /resources 或 /goods 链接", !resourceDetail.body.includes('href="/resources/') && !goodsDetail.body.includes('href="/goods/'));

  console.log("\n[5] 课程仅作为挂牌属性");
  check("市集不再展示课程库入口", !market.body.includes("热门课程") && !market.body.includes('href="/courses"'));

  console.log("\n[6] 订单页（不做支付）");
  const anonymousOrders = await get("/orders");
  check("未登录访问 /orders 跳转登录", isRedirect(anonymousOrders), `status=${anonymousOrders.status}`);
  check("未登录看不到订单内容", !anonymousOrders.body.includes("LEESEED"));

  const ordersPage = await get("/orders", cookie);
  check("登录后 /orders 返回 200", ordersPage.status === 200, `status=${ordersPage.status}`);
  check("订单页展示演示订单号", ordersPage.body.includes("LEESEED"));
  check("订单页含买入/卖出切换", ordersPage.body.includes("我买到的") && ordersPage.body.includes("我卖出的"));
  check("订单页说明不做支付", ordersPage.body.includes("不提供支付通道"));
  check("钱包页已下线", (await get("/wallet")).status === 404);
  check("导航不再出现钱包", !ordersPage.body.includes('href="/wallet"'));

  const orderDetail = await get(`/orders/${demoOrders[0]!.id}`, cookie);
  check("登录后可打开订单详情", orderDetail.status === 200, `status=${orderDetail.status}`);
  check("订单详情展示交易留言区", orderDetail.body.includes("交易留言"));
  check("订单详情不再出现付款字段", !orderDetail.body.includes("付款："));

  const otherUserOrder = await prisma.order.findFirstOrThrow({
    where: { buyerId: { not: demo.id }, sellerId: { not: demo.id } },
  });
  const forbidden = await get(`/orders/${otherUserOrder.id}`, cookie);
  check(
    "非交易方访问他人订单被拒绝",
    forbidden.status === 404 || isRedirect(forbidden) || forbidden.body.includes("404"),
    `status=${forbidden.status}`,
  );
  check("非交易方看不到订单内容", !forbidden.body.includes(otherUserOrder.orderNo));

  console.log("\n[7] 挂售页与导航");
  const publish = await get("/publish", cookie);
  check("登录后 /publish 返回 200", publish.status === 200, `status=${publish.status}`);
  check("挂售页含四种类型", ["资料", "实物", "求资料", "经验"].every((label) => publish.body.includes(label)));
  check("挂售页说明不做支付", publish.body.includes("不提供在线支付") || publish.body.includes("不提供支付通道"));

  check("顶部导航只剩市集/关于", market.body.includes(">市集<") && !market.body.includes(">课程<") && market.body.includes(">关于<"));

  console.log("\n[8] SEO");
  const sitemap = await get("/sitemap.xml");
  check("sitemap 返回 200", sitemap.status === 200);
  check("sitemap 不收录登录后的市集面板", !sitemap.body.includes("/market"));
  check(
    "sitemap 用统一的 /post/ 详情 URL",
    sitemap.body.includes(`/post/${encodeURIComponent(goodsPost.slug)}`) ||
      sitemap.body.includes(`/post/${goodsPost.slug}`),
  );
  check(
    "sitemap 不再包含任何旧路由",
    !["/resources", "/goods/", "/wanted", "/experience", "/search"].some((path) =>
      sitemap.body.includes(path),
    ),
  );

  const robots = await get("/robots.txt");
  check("robots.txt 返回 200", robots.status === 200);

  console.log("\n[9] 置顶指南与挂牌编号");
  const guide = await prisma.post.findFirst({
    where: { pinned: true, status: "PUBLISHED" },
    select: { slug: true, title: true, seq: true },
  });
  check("种子里有一条置顶挂牌", Boolean(guide), guide?.title);

  if (guide) {
    const pinnedAt = market.body.indexOf(guide.title);
    const pinnedMark = market.body.indexOf("置顶");
    check("置顶挂牌出现在市集信息流里", pinnedAt >= 0);
    check("信息流标出「置顶」", pinnedMark >= 0 && pinnedMark < pinnedAt);

    const guidePage = await get(`/post/${encodeURIComponent(guide.slug)}`);
    check(
      "详情页显示挂牌编号",
      guidePage.body.includes(`#${String(guide.seq).padStart(5, "0")}`),
      `#${String(guide.seq).padStart(5, "0")}`,
    );
  }

  const seqs = (await prisma.post.findMany({ select: { seq: true } })).map((row) => row.seq);
  check("编号是 1 起的连续序号", Math.min(...seqs) === 1 && Math.max(...seqs) === seqs.length, `1..${seqs.length}`);
  check("所有挂牌编号互不重复", new Set(seqs).size === seqs.length, `${new Set(seqs).size}/${seqs.length}`);
  check(
    "挂牌编号已进入详情页数据",
    goodsPost.seq > 0,
    `#${String(goodsPost.seq).padStart(5, "0")}`,
  );

  console.log("\n[10] 代课是独立市场");
  const substitutePage = await get("/substitute", cookie);
  check("GET /substitute 返回 200", substitutePage.status === 200, `status=${substitutePage.status}`);
  check(
    "代课页给出双向行情（求代课 / 接代课）",
    substitutePage.body.includes("求代课") && substitutePage.body.includes("接代课"),
  );
  check(
    "代课页覆盖上午 / 下午 / 晚上三个时段",
    ["上午", "下午", "晚上"].every((label) => substitutePage.body.includes(label)),
  );

  const substitutePost = await prisma.post.findFirst({
    where: { kind: "SUBSTITUTE", status: "PUBLISHED" },
    orderBy: { createdAt: "desc" },
    select: { id: true, slug: true, title: true, subSlotId: true, stock: true },
  });
  check("种子里有代课报价", Boolean(substitutePost), substitutePost?.subSlotId ?? "");
  check(
    "市集信息流不含代课挂牌",
    Boolean(substitutePost && !market.body.includes(substitutePost.title)),
  );
  check(
    "sitemap 不收录代课挂牌",
    Boolean(
      substitutePost &&
        !sitemap.body.includes(substitutePost.slug) &&
        !sitemap.body.includes(encodeURIComponent(substitutePost.slug)),
    ),
  );

  if (substitutePost) {
    const substituteDetail = await get(`/post/${encodeURIComponent(substitutePost.slug)}`);
    check("代课挂牌详情返回 200", substituteDetail.status === 200, `status=${substituteDetail.status}`);
    check(
      "代课详情给出登记意向入口",
      substituteDetail.body.includes("登记代课意向") ||
        substituteDetail.body.includes("名额已经满了"),
    );
  }

  await prisma.session.deleteMany({ where: { token: hashToken(rawToken) } });
  await prisma.$disconnect();

  console.log(
    failures === 0
      ? "\nHTTP 端到端验收全部通过 ✅"
      : `\nHTTP 端到端验收存在 ${failures} 项失败 ❌`,
  );
}

main()
  .catch((error) => {
    console.error(error);
    failures += 1;
  })
  .finally(() => {
    if (failures > 0) process.exitCode = 1;
  });
