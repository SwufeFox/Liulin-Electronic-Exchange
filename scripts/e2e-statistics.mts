// node --experimental-test-module-mocks --experimental-strip-types --import ./scripts/register-ts.mjs scripts/e2e-statistics.mts
import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import path from "node:path";
import { registerHooks } from "node:module";
import { DatabaseSync } from "node:sqlite";
import { mock } from "node:test";

const temporaryRoot = path.resolve(".alma");
mkdirSync(temporaryRoot, { recursive: true });
const directory = mkdtempSync(path.join(temporaryRoot, "lleex-statistics-"));
process.env.DATABASE_URL = `file:${path.join(directory, "test.db")}`;
const setup = new DatabaseSync(path.join(directory, "test.db"));
setup.exec(readFileSync(new URL("../prisma/schema.sql", import.meta.url), "utf8"));
setup.close();

registerHooks({
  resolve(specifier, context, nextResolve) {
    return nextResolve(specifier === "next/server" ? "next/server.js" : specifier, context);
  },
});
let current: { id: string; role: string; notifyBrowser: boolean } | null = null;
let worker = false;
mock.module(new URL("../src/lib/auth.ts", import.meta.url).href, {
  namedExports: { getCurrentUser: async () => current },
});
mock.module(new URL("../src/lib/runtime-env.ts", import.meta.url).href, {
  namedExports: {
    readRuntimeEnv: (name: string) => process.env[name],
    readRuntimeBinding: () => worker ? {} : undefined,
    IS_PRODUCTION: false,
  },
});
// 通知发送与本验收无关；付费授权使用真实 orders 服务和数据库。
mock.module(new URL("../src/server/notices.ts", import.meta.url).href, {
  namedExports: { notifyCounterparty: async () => undefined },
});

const { prisma } = await import("../src/lib/db.ts");
try {
  const { getVisitorIdentity } = await import("../src/lib/visitor.ts");
  const views = await import("../src/app/api/posts/views/route.ts");
  const notices = await import("../src/app/api/notices/route.ts");
  const go = await import("../src/app/go/[postId]/route.ts");
  const { cleanupPostViews, incrementPostView } = await import("../src/server/view-counter.ts");
  const { readBoundedJsonBody } = await import("../src/lib/bounded-json-body.ts");
  const totalChanges = async () => Number((await prisma.$queryRawUnsafe<{ value: bigint }[]>(
    'SELECT total_changes() AS value',
  ))[0].value);
  const request = (body: string, extra: Record<string, string> = {}) => new Request("https://site.invalid/api", {
    method: "POST",
    headers: { "content-type": "application/json", "content-length": String(Buffer.byteLength(body)), ...extra },
    body,
  });
  const identityRequest = (init: { cf?: string; ua?: string; xff?: string; real?: string }) => new Request("https://site.invalid", {
    headers: {
      ...(init.cf ? { "cf-connecting-ip": init.cf } : {}),
      ...(init.ua ? { "user-agent": init.ua } : {}),
      ...(init.xff ? { "x-forwarded-for": init.xff } : {}),
      ...(init.real ? { "x-real-ip": init.real } : {}),
    },
  });
  const nodeA = identityRequest({ cf: "203.0.113.1", ua: "a", xff: "198.51.100.1, 10.0.0.1" });
  const nodeSameIp = identityRequest({ cf: "203.0.113.9", ua: "b", xff: "198.51.100.1, 10.0.0.1" });
  const nodeOtherIp = identityRequest({ cf: "203.0.113.1", ua: "a", xff: "198.51.100.1, 10.0.0.2" });
  // Node 部署在反向代理后：只认最后一跳（代理观察到的对端），UA 和前置条目不改变身份。
  assert.deepEqual(getVisitorIdentity(nodeA, null), getVisitorIdentity(nodeSameIp, null));
  assert.notEqual(getVisitorIdentity(nodeA, null).visitorHash, getVisitorIdentity(nodeOtherIp, null).visitorHash);
  assert.deepEqual(
    getVisitorIdentity(identityRequest({ xff: "10.0.0.1" }), null),
    getVisitorIdentity(identityRequest({ xff: "1.2.3.4, 10.0.0.1" }), null),
  );
  // XFF 非法时退回 x-real-ip，不把垃圾值当作身份。
  assert.deepEqual(
    getVisitorIdentity(identityRequest({ real: "203.0.113.7" }), null),
    getVisitorIdentity(identityRequest({ xff: "not-an-ip", real: "203.0.113.7" }), null),
  );
  worker = true;
  const workerA = identityRequest({ cf: "203.0.113.1", ua: "a", xff: "198.51.100.1" });
  const workerSameIp = identityRequest({ cf: "203.0.113.1", ua: "b", xff: "198.51.100.2" });
  // Worker 忽略客户端可伪造的 UA / XFF，只认平台覆盖的 cf-connecting-ip。
  assert.deepEqual(getVisitorIdentity(workerA, null), getVisitorIdentity(workerSameIp, null));
  assert.notEqual(getVisitorIdentity(workerA, null).visitorHash, getVisitorIdentity(identityRequest({ cf: "203.0.113.2" }), null).visitorHash);
  assert.equal(getVisitorIdentity(workerA, { id: "buyer" }).visitorHash, getVisitorIdentity(workerSameIp, { id: "buyer" }).visitorHash);
  assert.notEqual(getVisitorIdentity(workerA, { id: "buyer" }).visitorHash, getVisitorIdentity(workerA, { id: "seller" }).visitorHash);
  worker = false;
  console.log("PASS: Worker/Node 身份信任边界及代理地址稳定性");

  for (const id of ["buyer", "seller", "other"]) {
    await prisma.$executeRawUnsafe('INSERT INTO "User" ("id", "username", "displayName", "passwordHash", "notifyBrowser") VALUES (?, ?, ?, ?, 1)', id, id, id, "unused");
  }
  const buyer = { id: "buyer", role: "USER", notifyBrowser: true };
  let seq = 0;
  for (const [id, url, priceCents, status] of [
    ["free", "https://example.org/resource", 0, "PUBLISHED"],
    ["paid", "https://example.org/paid", 100, "PUBLISHED"],
    ["legacy", null, 0, "PUBLISHED"],
    ["empty", null, 0, "PUBLISHED"],
    ["invalid", "javascript:alert(1)", 0, "PUBLISHED"],
    ["hidden", "https://example.org/hidden", 0, "HIDDEN"],
  ] as const) {
    await prisma.$executeRawUnsafe('INSERT INTO "Post" ("id", "seq", "slug", "title", "summary", "authorId", "externalUrl", "priceCents", "status") VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)', id, ++seq, id, id, id, "seller", url, priceCents, status);
  }
  const body = JSON.stringify({ ids: ["free", "free", "hidden", "missing"] });
  assert.equal((await views.POST(request(body))).status, 200);
  let afterView = await totalChanges();
  // UA 不参与身份；同一访客 30 分钟内重复上报不写库。
  for (let i = 0; i < 5; i++) assert.equal((await views.POST(request(body, { "user-agent": String(i) }))).status, 200);
  assert.equal(await totalChanges(), afterView);
  assert.equal((await prisma.post.findUniqueOrThrow({ where: { id: "free" }, select: { viewCount: true } })).viewCount, 1);
  assert.equal(await prisma.postView.count(), 1);
  // 不同代理对端是另一位访客，按 IP 去重后各自计数。
  assert.equal((await views.POST(request(body, { "x-forwarded-for": "203.0.113.9" }))).status, 200);
  assert.equal((await prisma.post.findUniqueOrThrow({ where: { id: "free" }, select: { viewCount: true } })).viewCount, 2);
  assert.equal(await prisma.postView.count(), 2);
  afterView = await totalChanges();
  assert.equal((await views.POST(request(" ".repeat(8193)))).status, 413);
  assert.equal((await views.POST(request(" ".repeat(8193), { "content-length": "1" }))).status, 413);
  const noLength = request(body); noLength.headers.delete("content-length");
  assert.equal((await views.POST(noLength)).status, 200);
  const largeNoLength = () => {
    const value = request(" ".repeat(8193));
    value.headers.delete("content-length");
    return value;
  };
  assert.equal((await views.POST(largeNoLength())).status, 413);
  assert.equal(await totalChanges(), afterView);
  // 分块传输按累计 UTF-8 字节计算；超限后取消流，不继续拉取后续内容。
  let cancelled = false;
  let chunksRead = 0;
  const chunked = new Request("https://site.invalid/api", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: new ReadableStream({
      pull(controller) {
        chunksRead++;
        controller.enqueue(new TextEncoder().encode("中".repeat(1366)));
      },
      cancel() { cancelled = true; },
    }, { highWaterMark: 0 }),
    duplex: "half",
  } as RequestInit & { duplex: string });
  assert.equal((await views.POST(chunked)).status, 413);
  assert.equal(chunksRead, 2);
  assert.equal(cancelled, true);
  assert.deepEqual(await readBoundedJsonBody(request(body, { "content-length": "1" }), 8192), { body });
  assert.deepEqual(await readBoundedJsonBody(request(body, { "content-length": "8192" }), 8192), { body });
  console.log("PASS: 重复 views 零写，无长度小 body 通过，大 body/分块累计超限 413 并取消");

  current = buyer;
  await prisma.notice.createMany({ data: [
    { id: "notice", userId: "buyer", kind: "message", title: "test", body: "test", href: "/", wantBrowser: true },
    { id: "foreign", userId: "other", kind: "message", title: "test", body: "test", href: "/", wantBrowser: true },
    { id: "disabled", userId: "buyer", kind: "message", title: "test", body: "test", href: "/", wantBrowser: false },
  ] });
  const ack = JSON.stringify({ ids: ["notice", "notice", "foreign", "disabled"] });
  assert.equal((await notices.GET()).headers.get("cache-control"), "private, no-store");
  const beforeAck = await totalChanges();
  assert.equal((await notices.POST(request(ack))).headers.get("cache-control"), "private, no-store");
  assert.equal(await totalChanges(), beforeAck + 1);
  const afterAck = await totalChanges();
  for (let i = 0; i < 5; i++) await notices.POST(request(ack));
  assert.equal(await totalChanges(), afterAck);
  const noLengthAck = request(ack); noLengthAck.headers.delete("content-length");
  const ackResponse = await notices.POST(noLengthAck);
  assert.equal(ackResponse.status, 200);
  assert.equal(ackResponse.headers.get("cache-control"), "private, no-store");
  for (const invalidRequest of [request(" ".repeat(8193)), request(" ".repeat(8193), { "content-length": "1" }), largeNoLength()]) {
    const response = await notices.POST(invalidRequest);
    assert.equal(response.status, 413);
    assert.equal(response.headers.get("cache-control"), "private, no-store");
  }
  current = null;
  assert.equal((await notices.GET()).headers.get("cache-control"), "private, no-store");
  assert.equal((await notices.POST(request(ack))).headers.get("cache-control"), "private, no-store");
  console.log("PASS: 重复 ack 实际 total_changes 零增长，所有 notices 响应禁止共享缓存");

  await prisma.asset.create({ data: { id: "old-asset", postId: "legacy", fileName: "old", storageKey: "old", mimeType: "text/plain", sizeBytes: 1 } });
  const context = (postId: string) => ({ params: Promise.resolve({ postId }) });
  const checkPrivate = (response: Response) => {
    assert.equal(response.headers.get("cache-control"), "private, no-store");
    assert.equal(response.status, 307);
    assert.ok(response.headers.get("location"));
    return response;
  };
  const get = async (id: string, headers: Record<string, string> = {}) => checkPrivate(await go.GET(new Request(`https://site.invalid/go/${id}`, { headers }), context(id)));
  const head = async (id: string) => checkPrivate(await go.HEAD(new Request(`https://site.invalid/go/${id}`, { method: "HEAD" }), context(id)));
  for (const id of ["free", "paid", "legacy", "empty", "invalid", "hidden", "missing"]) {
    const before = await totalChanges();
    const response = await head(id);
    assert.equal(await totalChanges(), before);
    const prefetch = await get(id, { purpose: "prefetch" });
    assert.equal(prefetch.headers.get("location"), response.headers.get("location"));
    assert.equal(await totalChanges(), before);
  }
  for (const id of ["legacy", "empty", "invalid", "hidden", "missing", "paid"]) {
    const before = await totalChanges();
    await get(id);
    assert.equal(await totalChanges(), before);
  }
  await get("free");
  const afterDownload = await totalChanges();
  // UA 不参与身份；同一访客 6 小时内只记一次下载。
  await get("free", { "user-agent": "changed" });
  assert.equal(await totalChanges(), afterDownload);
  assert.equal(await prisma.download.count({ where: { postId: "free" } }), 1);
  // 另一位访客（不同代理对端）会新增一条下载记录。
  await get("free", { "x-forwarded-for": "203.0.113.9" });
  assert.equal(await prisma.download.count({ where: { postId: "free" } }), 2);
  assert.equal((await prisma.asset.findUniqueOrThrow({ where: { id: "old-asset" } })).downloadCount, 0);
  assert.equal((await prisma.post.findUniqueOrThrow({ where: { id: "legacy" }, select: { downloadCount: true } })).downloadCount, 0);
  current = buyer;
  assert.equal((await get("paid")).headers.get("location"), "https://site.invalid/post/paid");
  await prisma.order.create({ data: { id: "order", orderNo: "order", postId: "paid", buyerId: "buyer", sellerId: "seller", kind: "RESOURCE", title: "paid", unitPriceCents: 100, totalCents: 100, status: "ACCEPTED" } });
  const beforePaidHead = await totalChanges();
  assert.equal((await head("paid")).headers.get("location"), "https://example.org/paid");
  assert.equal(await totalChanges(), beforePaidHead);
  assert.equal((await get("paid")).headers.get("location"), "https://example.org/paid");
  assert.equal(await prisma.download.count({ where: { postId: "paid" } }), 1);
  console.log("PASS: HEAD/prefetch 零写，付费权限保留，旧附件/无外链/非法外链不计数");

  await prisma.postView.createMany({ data: Array.from({ length: 250 }, (_, i) => ({ postId: "free", visitorHash: `old-${i}`, createdAt: new Date(0) })) });
  const oldViews = () => prisma.postView.count({ where: { createdAt: { lt: new Date(1000) } } });
  const beforeInvalid = await totalChanges();
  assert.equal((await views.POST(request(JSON.stringify({ ids: ["missing", "hidden"] })))).status, 200);
  assert.equal(await oldViews(), 250);
  assert.equal(await totalChanges(), beforeInvalid);
  assert.equal(await cleanupPostViews("hidden"), 0);
  assert.equal(await cleanupPostViews("missing"), 0);
  await incrementPostView("free", "fresh");
  assert.equal(await oldViews(), 250);

  // 有效 ID 查询后挂牌被隐藏，DELETE 和计数都必须重新检查发布状态。
  const published = await prisma.post.findMany({ where: { id: "free", status: "PUBLISHED" }, select: { id: true } });
  assert.equal(published.length, 1);
  await prisma.post.update({ where: { id: "free" }, data: { status: "HIDDEN" } });
  try {
    assert.equal(await cleanupPostViews(published[0].id), 0);
    assert.equal(await incrementPostView(published[0].id, "hidden-race"), false);
    assert.equal(await oldViews(), 250);
  } finally {
    await prisma.post.update({ where: { id: "free" }, data: { status: "PUBLISHED" } });
  }

  const batchIds = Array.from({ length: 25 }, (_, i) => `batch-${i}`);
  await prisma.post.createMany({ data: batchIds.map((id) => ({ id, seq: ++seq, slug: id, title: id, summary: id, authorId: "seller" })) });
  assert.equal((await views.POST(request(JSON.stringify({ ids: batchIds })))).status, 200);
  // 路由层每天最多清理一次（此前已触发过），过期记录保持 250；直接驱动清理验证单次上限。
  assert.equal(await oldViews(), 250);
  assert.equal(await cleanupPostViews("free"), 100);
  assert.equal(await oldViews(), 150);
  assert.equal(await prisma.postView.count({ where: { postId: { in: batchIds } } }), 25);
  assert.equal((await prisma.post.aggregate({ where: { id: { in: batchIds } }, _sum: { viewCount: true } }))._sum.viewCount, 25);
  console.log("PASS: 无效 ID 清理零行，状态变化阻止清理，increment 不清理，单次清理最多删除 100/250 行");

  const originalNow = Date.now;
  const fixedNow = Date.now();
  try {
    Date.now = () => fixedNow;
    assert.equal(await incrementPostView("free", "boundary"), true);
    Date.now = () => fixedNow + 30 * 60 * 1000 - 1;
    assert.equal(await incrementPostView("free", "boundary"), false);
    Date.now = () => fixedNow + 30 * 60 * 1000;
    assert.equal(await incrementPostView("free", "boundary"), true);
  } finally {
    Date.now = originalNow;
  }
  const plan = await prisma.$queryRawUnsafe<{ detail: string }[]>('EXPLAIN QUERY PLAN SELECT "postId", "visitorHash" FROM "PostView" WHERE "createdAt" < ? ORDER BY "createdAt" LIMIT 100', new Date().toISOString());
  assert.ok(plan.some((row) => row.detail.includes("PostView_createdAt_idx")));
  console.log("PASS: 30 分钟去重边界保留，清理查询实际使用 createdAt 索引");
} finally {
  await prisma.$disconnect();
  mock.restoreAll();
  rmSync(directory, { recursive: true, force: true });
}
