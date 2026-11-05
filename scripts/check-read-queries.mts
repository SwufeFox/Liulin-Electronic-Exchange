import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import { PrismaClient } from "@prisma/client";
import { NodeSqliteAdapterFactory } from "../src/lib/node-sqlite-adapter";
import { orderAttentionFor } from "../src/lib/order-attention";
import { heatScore } from "../src/lib/market";
import { getSubstituteSlots, addSubstituteDays } from "../src/lib/substitute";
import { statDateKey } from "../src/lib/format";

// 真实 Prisma + SQLite，独立临时库；不修改开发数据，也不生成客户端。
const temporaryRoot = path.resolve(".alma");
mkdirSync(temporaryRoot, { recursive: true });
const directory = mkdtempSync(path.join(temporaryRoot, "lleex-read-queries-"));
const databasePath = path.join(directory, "test.db");
process.env.DATABASE_URL = `file:${databasePath}`;
process.env.NODE_ENV = "test";
const sqlite = new DatabaseSync(databasePath);
sqlite.exec(readFileSync(new URL("../prisma/worker/migrations/0001_init.sql", import.meta.url), "utf8"));
sqlite.exec(readFileSync(new URL("../prisma/schema.sql", import.meta.url), "utf8"));
const client = new PrismaClient({
  adapter: new NodeSqliteAdapterFactory({ url: `file:${databasePath}` }),
  log: [{ emit: "event", level: "query" }],
});
const queries: Array<{ query: string; params: string }> = [];
client.$on("query", (event) => queries.push(event));
(globalThis as typeof globalThis & { __leePrisma?: PrismaClient }).__leePrisma = client;
const originalNow = Date.now;
const now = Date.parse("2026-10-24T10:00:00.000Z");
Date.now = () => now;
const timestamp = (offset: number) => new Date(now + offset).toISOString();
const date = "2026-10-24";
const slot = getSubstituteSlots()[0]!;

try {
  const { listPosts, SEARCH_CANDIDATE_LIMIT } = await import("../src/server/posts");
  const { getSubstituteBook, getSubstituteIndex, SUBSTITUTE_CARD_LIMIT } = await import("../src/server/substitute");
  const { getHeaderAttention } = await import("../src/server/attention");
  const { getMarketSnapshot, getDownloadTrend, getHotCourses } = await import("../src/server/market");
  const user = sqlite.prepare(`INSERT INTO "User" (id, username, "displayName", "passwordHash", "updatedAt") VALUES (?, ?, ?, ?, '2026-10-24T10:00:00.000Z')`);
  user.run("buyer", "buyer", "买家", "unused");
  user.run("seller", "seller", "卖家", "unused");
  user.run("other", "other", "其他同学", "unused");
  sqlite.exec(`INSERT INTO "Course" (id, slug, name, code, "updatedAt") VALUES ('course', 'economics', '计量经济学', 'ECON101', '2026-10-24T10:00:00.000Z');
    INSERT INTO "Category" (id, slug, name) VALUES ('category', 'notes', '笔记');
    INSERT INTO "Tag" (id, slug, name) VALUES ('tag', 'final', '期末');`);
  const post = sqlite.prepare(`INSERT INTO "Post"
    (id, slug, seq, kind, title, summary, body, "authorId", "createdAt", "updatedAt", "priceCents", "viewCount")
    VALUES (?, ?, ?, 'RESOURCE', ?, '', ?, 'seller', ?, ?, 100, ?)`);
  for (let i = 1; i <= SEARCH_CANDIDATE_LIMIT + 30; i++) {
    post.run(`p${i}`, `p${i}`, i, i === 1 ? "旧内容独有词" : "笔记", i === 1 ? "旧内容独有词" : "正文子串中文", timestamp(i - 2000), timestamp(0), i % 19);
  }
  sqlite.exec(`UPDATE "Post" SET "courseId" = 'course', "categoryId" = 'category' WHERE id = 'p1030';
    INSERT INTO "PostTag" ("postId", "tagId") VALUES ('p1030', 'tag');`);

  assert.equal((await listPosts({ q: "中文" })).total, SEARCH_CANDIDATE_LIMIT);
  assert.equal((await listPosts({ q: "旧内容独有词" })).total, 0);
  for (const q of ["期末", "计量", "econ101", "卖家", "sElLeR", "%", "_"]) {
    const result = await listPosts({ q });
    const legacy = await client.post.count({ where: {
      status: "PUBLISHED", kind: { not: "SUBSTITUTE" },
      id: { not: "p1" },
      OR: [
        { title: { contains: q } }, { summary: { contains: q } }, { body: { contains: q } },
        { tags: { some: { tag: { name: { contains: q } } } } },
        { course: { is: { name: { contains: q } } } },
        ...Array.from(new Set([q, q.toUpperCase(), q.toLowerCase()])).map((code) => ({ course: { is: { code: { contains: code } } } })),
        { author: { is: { OR: [{ username: { contains: q } }, { displayName: { contains: q } }] } } },
      ],
    } });
    assert.equal(result.total, Math.min(legacy, SEARCH_CANDIDATE_LIMIT), q);
  }
  assert.equal((await listPosts({ q: "中文", course: "economics", tag: "final", category: "notes", author: "seller" })).total, 1);
  assert.equal((await listPosts({ q: "中文", kind: "GOODS" })).total, 0);
  assert.equal((await listPosts({})).total, SEARCH_CANDIDATE_LIMIT + 30);
  const first = await listPosts({ q: "中文", pageSize: 6, page: 1 });
  const second = await listPosts({ q: "中文", pageSize: 6, page: 2 });
  assert.equal(first.posts.length, 6);
  assert.equal(second.posts.length, 6);
  assert.equal(new Set([...first.posts, ...second.posts].map((p) => p.id)).size, 12);
  const searchQuery = queries.find((q) => q.query.includes("WITH candidates AS MATERIALIZED"))!;
  const plan = sqlite.prepare(`EXPLAIN QUERY PLAN ${searchQuery.query}`).all(...JSON.parse(searchQuery.params));
  assert(plan.some((row) => String(row.detail).includes("MATERIALIZE candidates")));
  console.log("PASS: 搜索候选物化最多1000条，中文/标签/课程/作者/通配符与旧contains一致，分页无重复");
  console.log("SEARCH PLAN:", plan.map((row) => row.detail).join(" | "));
  // 在实际SQL上计数LIKE调用；委托另一连接的原生LIKE，保留SQLite匹配语义。
  const native = new DatabaseSync(databasePath);
  try {
    const nativeLike = native.prepare('SELECT ? LIKE ? AS value');
    let calls = 0;
    sqlite.function("like", (pattern, value) => {
      calls++;
      return Number(nativeLike.get(value, pattern)?.value ?? 0);
    });
    const params = JSON.parse(searchQuery.params) as Array<string | number>;
    assert.equal(params[1], SEARCH_CANDIDATE_LIMIT);
    sqlite.prepare(searchQuery.query).all(...params);
    const boundedCalls = calls;
    calls = 0;
    params[1] = SEARCH_CANDIDATE_LIMIT + 30;
    sqlite.prepare(searchQuery.query).all(...params);
    assert(boundedCalls < calls);
    console.log(`LIKE CALLS: 无候选上限 ${calls} -> 物化1000条 ${boundedCalls}（不代表候选收集已走排序索引）`);
  } finally {
    native.close();
  }

  const quote = sqlite.prepare(`INSERT INTO "Post"
    (id, slug, seq, kind, title, summary, "authorId", "subSide", "subSlotId", "subDate", "subPeriods", "priceCents", stock, "salesCount", "createdAt", "updatedAt")
    VALUES (?, ?, ?, 'SUBSTITUTE', '代课', '', 'seller', ?, ?, ?, ?, ?, ?, ?, ?, ?)`);
  const quoteCount = SUBSTITUTE_CARD_LIMIT + 25;
  for (let i = 0; i < quoteCount; i++) {
    quote.run(`q${i}`, `q${i}`, 2000 + i, i % 2 ? "TAKE" : "SEEK", slot.id, date, slot.periods,
      i === 0 ? 9900 : 1000 + i, 2, i === 0 ? 3 : 0, timestamp(i), timestamp(0));
  }
  quote.run("previous", "previous", 2500, "SEEK", slot.id, addSubstituteDays(date, -1), slot.periods, 4950, 1, 1, timestamp(-86400000), timestamp(0));
  quote.run("invalid", "invalid", 2501, "SEEK", "invalid-slot", date, 2, 999999, 1, 999, timestamp(0), timestamp(0));
  const book = await getSubstituteBook(date);
  assert.equal(book.totals.seek + book.totals.take, quoteCount);
  assert.equal(book.totals.volume, 3);
  assert.equal(book.rows.reduce((n, row) => n + row.seek.quotes.length + row.take.quotes.length, 0), SUBSTITUTE_CARD_LIMIT);
  const row = book.rows.find((row) => row.slot.id === slot.id)!;
  assert.equal(row.seek.best, 9900);
  assert.equal(row.take.best, 1001);
  assert.equal(row.seek.open + row.take.open, quoteCount * 2);
  assert.equal(row.lastCents, 9900);
  assert.deepEqual(await getSubstituteIndex(date), { value: 9900, changePct: 100, sample: quoteCount });
  sqlite.exec(`UPDATE "Post" SET "salesCount" = 0 WHERE id = 'q0'`);
  assert.equal((await getSubstituteIndex(date)).value, Math.round((9900 + (quoteCount - 1) * (1001 + 1000 + quoteCount - 1) / 2) / quoteCount));
  assert.deepEqual(await getSubstituteIndex("2026-01-01"), { value: null, changePct: null, sample: 0 });
  console.log("PASS: 125条报价只返回100张卡片，完整笔数/库存/最优价/旧成交/指数均保留，含无成交和空日");

  let expectedOrders = 0;
  let expectedSubstitutes = 0;
  let orderNo = 0;
  const insertOrder = sqlite.prepare(`INSERT INTO "Order"
    (id, "orderNo", "buyerId", "sellerId", title, kind, "unitPriceCents", "totalCents", status, "updatedAt")
    VALUES (?, ?, ?, ?, '', ?, 1, 1, ?, '2026-10-24T10:00:00.000Z')`);
  for (const status of ["PENDING", "ACCEPTED", "COMPLETED", "CANCELLED"]) {
    for (const role of ["buyer", "seller", "unrelated"]) {
      for (const lastSender of [null, "buyer", "seller"]) {
        for (const hasReview of [false, true]) {
          for (const kind of ["RESOURCE", "SUBSTITUTE"]) {
            const id = `o${orderNo++}`;
            const buyerId = role === "buyer" ? "buyer" : "other";
            const sellerId = role === "seller" ? "buyer" : "seller";
            insertOrder.run(id, id, buyerId, sellerId, kind, status);
            if (lastSender) {
              // 较旧的对方留言不应覆盖最近一条自己的回复。
              sqlite.prepare('INSERT INTO "OrderMessage" (id, "orderId", "senderId", body, "createdAt") VALUES (?, ?, ?, ?, ?)').run(`${id}-old`, id, "other", "旧留言", timestamp(-1000));
              sqlite.prepare('INSERT INTO "OrderMessage" (id, "orderId", "senderId", body, "createdAt") VALUES (?, ?, ?, ?, ?)').run(`${id}-new`, id, lastSender, "最后留言", timestamp(0));
            }
            if (hasReview) sqlite.prepare('INSERT INTO "Review" (id, "orderId", "authorId", "targetUserId", rating) VALUES (?, ?, ?, ?, 5)').run(`r${id}`, id, buyerId, sellerId);
            const relevant = buyerId === "buyer" || sellerId === "buyer";
            const attention = orderAttentionFor({ buyerId, sellerId, status, hasReview, lastMessageSenderId: lastSender }, "buyer");
            if (relevant && (attention.needsAction || attention.awaitingReply)) {
              expectedOrders++;
              if (kind === "SUBSTITUTE") expectedSubstitutes++;
            }
          }
        }
      }
    }
  }
  sqlite.exec(`INSERT INTO "Report" (id, "targetType", "targetId", reason) VALUES ('report', 'POST', 'p1', 'test');
    INSERT INTO "SubstituteOrder" (id, "courseName", campus, location, "startsAt", "endsAt", "rewardCents", side, status, "publisherId", "takerId", "deadlineAt", "updatedAt")
    VALUES ('matched', '课程', '柳林', '教室', '2026-10-24T10:00:00Z', '2026-10-24T12:00:00Z', 100, 'SEEK', 'MATCHED', 'buyer', 'seller', '2026-10-24T09:00:00Z', '2026-10-24T10:00:00Z')`);
  expectedSubstitutes++;
  const attention = await getHeaderAttention("buyer", true);
  assert.deepEqual(attention, { orders: expectedOrders, substitutes: expectedSubstitutes, moderation: 1 });
  assert.equal((await getHeaderAttention("buyer", false)).moderation, 0);
  assert.deepEqual(await getHeaderAttention("nobody", false), { orders: 0, substitutes: 0, moderation: 0 });
  console.log(`PASS: ${orderNo}组订单与orderAttentionFor对照，涵盖角色/状态/回复/评价/代课/权限`);

  // 半分边界及其前后1ms：SQLite ROUND 的十进制修正不能替代 Math.round。
  for (let offset = -1; offset <= 1; offset++) {
    sqlite.prepare('UPDATE "Post" SET "createdAt" = ?, "viewCount" = 1 WHERE id = ?')
      .run(timestamp(-(13 * 24 + 8) * 3600000 + offset), `p${offset + 2}`);
  }
  const snapshot = await getMarketSnapshot();
  const allMarketPosts = await client.post.findMany({ where: { status: "PUBLISHED", kind: { not: "SUBSTITUTE" } } });
  assert.equal(snapshot.totalPosts, allMarketPosts.length);
  assert.equal(snapshot.indexValue, allMarketPosts.reduce((sum, post) => sum + heatScore(post), 0));
  assert.equal(snapshot.averagePriceCents, 100);
  const courses = await getHotCourses();
  assert.equal(courses[0]?.repositoryCount, 1);
  const dayStart = new Date(`${statDateKey(new Date())}T00:00:00+08:00`).getTime();
  const download = sqlite.prepare('INSERT INTO "Download" (id, "postId", "createdAt") VALUES (?, ?, ?)');
  download.run("d-before", "p1", new Date(dayStart - 1).toISOString());
  download.run("d-start", "p1", new Date(dayStart).toISOString());
  download.run("d-end", "p1", new Date(dayStart + 86400000 - 1).toISOString());
  const trend = await getDownloadTrend(2);
  assert.deepEqual(trend.values, [1, 2]);
  console.log("PASS: 市场全量总数/逐帖热度聚合/均价/课程聚合，UTC+8自然日边界下载计数");
} finally {
  Date.now = originalNow;
  await client.$disconnect();
  sqlite.close();
  delete (globalThis as typeof globalThis & { __leePrisma?: PrismaClient }).__leePrisma;
  rmSync(directory, { recursive: true, force: true });
}
