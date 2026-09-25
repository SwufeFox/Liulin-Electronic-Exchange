/**
 * Local HTTP authorization/download checks using isolated synthetic records.
 * Run against the app with E2E_BASE_URL, e.g. http://127.0.0.1:3211.
 */
import "dotenv/config";
import { createHash, randomBytes } from "node:crypto";
import { mkdir, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { PrismaClient } from "@prisma/client";
import { NodeSqliteAdapterFactory } from "../src/lib/node-sqlite-adapter.ts";
import { env, resolveStorageKey } from "../src/lib/env.ts";

const BASE = process.env.E2E_BASE_URL ?? "http://127.0.0.1:3211";
const rawDb = env.databaseUrl.replace(/^file:/, "");
const dbPath = path.isAbsolute(rawDb) ? rawDb : path.resolve(process.cwd(), "prisma", rawDb);
const prisma = new PrismaClient({ adapter: new NodeSqliteAdapterFactory({ url: `file:${dbPath}` }) });
const ids = {
  alice: "e2e-security-alice",
  bob: "e2e-security-bob",
  admin: "e2e-security-admin",
  banned: "e2e-security-banned",
  paidFile: "e2e-security-paid-file",
  paidExternal: "e2e-security-paid-external",
  freeHtml: "e2e-security-free-html",
  hidden: "e2e-security-hidden",
  paidAsset: "e2e-security-paid-asset",
  htmlAsset: "e2e-security-html-asset",
  hiddenAsset: "e2e-security-hidden-asset",
  privateOrder: "e2e-security-private-order",
  bannedOrder: "e2e-security-banned-order",
  comment: "e2e-security-comment",
};
const userIds = [ids.alice, ids.bob, ids.admin, ids.banned];
const postIds = [ids.paidFile, ids.paidExternal, ids.freeHtml, ids.hidden];
const storageKeys = ["security-e2e/paid.txt", "security-e2e/marker.html", "security-e2e/hidden.txt"];
const cookies: Record<string, string> = {};
let failures = 0;

function check(label: string, ok: boolean, detail = "") {
  console.log(`  ${ok ? "PASS" : "FAIL"} ${label}${detail ? ` — ${detail}` : ""}`);
  if (!ok) failures += 1;
}

function tokenHash(token: string) {
  return createHash("sha256").update(`${token}:${env.authSecret}`).digest("hex");
}

async function cleanup() {
  await prisma.session.deleteMany({ where: { userId: { in: userIds } } });
  await prisma.download.deleteMany({ where: { postId: { in: postIds } } });
  await prisma.report.deleteMany({ where: { postId: { in: postIds } } });
  await prisma.order.deleteMany({
    where: {
      OR: [
        { id: ids.privateOrder },
        { id: ids.bannedOrder },
        { buyerId: { in: userIds } },
        { sellerId: { in: userIds } },
        { postId: { in: postIds } },
      ],
    },
  });
  await prisma.comment.deleteMany({ where: { postId: { in: postIds } } });
  await prisma.like.deleteMany({ where: { postId: { in: postIds } } });
  await prisma.favorite.deleteMany({ where: { postId: { in: postIds } } });
  await prisma.asset.deleteMany({ where: { id: { in: [ids.paidAsset, ids.htmlAsset, ids.hiddenAsset] } } });
  await prisma.post.deleteMany({ where: { id: { in: postIds } } });
  await prisma.user.deleteMany({ where: { id: { in: userIds } } });
  await Promise.all(storageKeys.map((key) => rm(resolveStorageKey(key), { force: true }).catch(() => undefined)));
  await rm(resolveStorageKey("security-e2e"), { recursive: true, force: true }).catch(() => undefined);
}

async function makeSession(userId: string, label: string) {
  const token = randomBytes(32).toString("hex");
  await prisma.session.create({
    data: { token: tokenHash(token), userId, userAgent: "e2e-security", expiresAt: new Date(Date.now() + 60 * 60 * 1000) },
  });
  cookies[label] = `lee_session=${token}`;
}

async function request(url: string, cookie?: string, method = "GET") {
  const response = await fetch(new URL(url, BASE), {
    method,
    redirect: "manual",
    headers: cookie ? { cookie } : undefined,
  });
  return {
    status: response.status,
    location: response.headers.get("location"),
    contentType: response.headers.get("content-type"),
    contentDisposition: response.headers.get("content-disposition"),
    nosniff: response.headers.get("x-content-type-options"),
    body: await response.text(),
  };
}

function redirectPath(result: Awaited<ReturnType<typeof request>>) {
  if (result.location) return new URL(result.location, BASE).pathname;
  const match = result.body.match(/http-equiv="refresh"\s+content="\d+;url=([^"]+)"/i);
  return match ? new URL(match[1]!.replace(/&amp;/g, "&"), BASE).pathname : "";
}

async function createPost(id: string, slug: string, title: string, priceCents: number, status = "PUBLISHED", externalUrl: string | null = null) {
  const maxSeq = (await prisma.post.aggregate({ _max: { seq: true } }))._max.seq ?? 0;
  return prisma.post.create({
    data: {
      id,
      seq: maxSeq + 1,
      slug,
      kind: "RESOURCE",
      title,
      summary: `Synthetic security fixture for ${title}`,
      body: "Synthetic only.",
      authorId: ids.bob,
      resourceType: "NOTE",
      license: "ORIGINAL",
      priceCents,
      status,
      externalUrl,
    },
  });
}

async function main() {
  await cleanup();
  try {
    const accountData = [
      [ids.alice, "e2e_security_alice", "Alice Security", "USER"],
      [ids.bob, "e2e_security_bob", "Bob Security", "USER"],
      [ids.admin, "e2e_security_admin", "Admin Security", "ADMIN"],
      [ids.banned, "e2e_security_banned", "Banned Security", "USER"],
    ] as const;
    for (const [id, username, displayName, role] of accountData) {
      await prisma.user.create({ data: { id, username, displayName, role, status: "ACTIVE", passwordHash: "synthetic-only-not-a-password" } });
    }
    await makeSession(ids.alice, "alice");
    await makeSession(ids.bob, "bob");
    await makeSession(ids.admin, "admin");
    await makeSession(ids.banned, "banned");

    await mkdir(resolveStorageKey("security-e2e"), { recursive: true });
    await writeFile(resolveStorageKey(storageKeys[0]!), "synthetic paid content\n");
    await writeFile(resolveStorageKey(storageKeys[1]!), '<!doctype html><script>document.documentElement.dataset.syntheticExecuted="yes"</script>');
    await writeFile(resolveStorageKey(storageKeys[2]!), "hidden synthetic content\n");
    await createPost(ids.paidFile, "e2e-security-paid-file", "E2E paid file", 100);
    await createPost(ids.paidExternal, "e2e-security-paid-external", "E2E paid external", 100, "PUBLISHED", "https://example.invalid/private-synthetic-resource");
    await createPost(ids.freeHtml, "e2e-security-free-html", "E2E harmless HTML marker", 0);
    await createPost(ids.hidden, "e2e-security-hidden", "E2E hidden post", 0, "HIDDEN");
    await prisma.asset.createMany({
      data: [
        { id: ids.paidAsset, postId: ids.paidFile, fileName: "paid.txt", storageKey: storageKeys[0]!, mimeType: "text/plain", sizeBytes: 22 },
        { id: ids.htmlAsset, postId: ids.freeHtml, fileName: `${"界".repeat(64)} marker.html`, storageKey: storageKeys[1]!, mimeType: "text/html", sizeBytes: 90 },
        { id: ids.hiddenAsset, postId: ids.hidden, fileName: "hidden.txt", storageKey: storageKeys[2]!, mimeType: "text/plain", sizeBytes: 25 },
      ],
    });
    const orderData = (id: string, orderNo: string, buyerId: string) => ({
      id, orderNo, buyerId, sellerId: ids.bob, postId: ids.paidFile,
      title: "E2E private order", kind: "RESOURCE", unitPriceCents: 100,
      quantity: 1, shippingFeeCents: 0, totalCents: 100, status: "PENDING", deliveryType: "DOWNLOAD",
    });
    await prisma.order.create({ data: orderData(ids.privateOrder, "E2ESECURITYPRIVATE", ids.bob) });
    await prisma.order.create({ data: orderData(ids.bannedOrder, "E2ESECURITYBANNED", ids.banned) });
    await prisma.comment.create({
      data: {
        id: ids.comment,
        postId: ids.paidFile,
        authorId: ids.bob,
        body: "Synthetic comment for HTTP mutation tests.",
      },
    });

    console.log("\n[1] HTTP authorization / IDOR");
    const privateAlice = await request(`/orders/${ids.privateOrder}`, cookies.alice);
    const privateBob = await request(`/orders/${ids.privateOrder}`, cookies.bob);
    check("Alice cannot read Bob's private order", !privateAlice.body.includes("E2E private order"), `status=${privateAlice.status}`);
    check("Bob can read his own order", privateBob.status === 200 && privateBob.body.includes("E2E private order"), `status=${privateBob.status}`);
    const hiddenBob = await request(`/post/e2e-security-hidden`, cookies.bob);
    const hiddenAlice = await request(`/post/e2e-security-hidden`, cookies.alice);
    check("hidden post remains visible only to owner", hiddenBob.body.includes("E2E hidden post") && !hiddenAlice.body.includes("E2E hidden post"), `owner=${hiddenBob.status} other=${hiddenAlice.status}`);
    const regularAdmin = await request("/admin/reports", cookies.alice);
    const adminPage = await request("/admin/reports", cookies.admin);
    check("normal user is rejected from moderation page", redirectPath(regularAdmin) === "/" || !regularAdmin.body.includes("举报管理"), `status=${regularAdmin.status} redirect=${redirectPath(regularAdmin)}`);
    check("admin can access moderation page", adminPage.status === 200, `status=${adminPage.status}`);
    const anonymousOrder = await request(`/orders/${ids.privateOrder}`);
    check("anonymous visitor is rejected from private order", redirectPath(anonymousOrder) === "/login", `status=${anonymousOrder.status} redirect=${redirectPath(anonymousOrder)}`);

    console.log("\n[1b] HTTP mutation endpoint boundaries");
    const [patchPost, deleteComment, patchOrder, postFile] = await Promise.all([
      request(`/api/posts/${ids.paidFile}`, cookies.alice, "PATCH"),
      request(`/api/comments/${ids.comment}`, cookies.alice, "DELETE"),
      request(`/orders/${ids.privateOrder}`, cookies.alice, "PATCH"),
      request(`/files/${ids.paidAsset}`, cookies.alice, "POST"),
    ]);
    const [postAfterMutation, commentAfterMutation, orderAfterMutation] = await Promise.all([
      prisma.post.findUniqueOrThrow({ where: { id: ids.paidFile }, select: { title: true } }),
      prisma.comment.findUnique({ where: { id: ids.comment }, select: { id: true } }),
      prisma.order.findUniqueOrThrow({ where: { id: ids.privateOrder }, select: { status: true } }),
    ]);
    const notFoundOrMethodNotAllowed = (status: number) => status === 404 || status === 405;
    check(
      "direct PATCH cannot edit another user's listing",
      notFoundOrMethodNotAllowed(patchPost.status) && postAfterMutation.title === "E2E paid file",
      `status=${patchPost.status}`,
    );
    check(
      "direct DELETE cannot remove another user's comment",
      notFoundOrMethodNotAllowed(deleteComment.status) && commentAfterMutation?.id === ids.comment,
      `status=${deleteComment.status}`,
    );
    check(
      "cross-user order PATCH neither exposes nor changes the order",
      (redirectPath(patchOrder) === "/login" || !patchOrder.body.includes("E2E private order"))
        && orderAfterMutation.status === "PENDING",
      `status=${patchOrder.status} redirect=${redirectPath(patchOrder)}`,
    );
    check(
      "download route rejects POST mutation",
      notFoundOrMethodNotAllowed(postFile.status),
      `status=${postFile.status}`,
    );

    console.log("\n[2] Paid file and external-resource authorization");
    const deniedPaidFile = await request(`/files/${ids.paidAsset}`, cookies.alice);
    const ownerPaidFile = await request(`/files/${ids.paidAsset}`, cookies.bob);
    check("Alice cannot download Bob's paid file", deniedPaidFile.status === 307 && (deniedPaidFile.location ?? "").includes("/post/e2e-security-paid-file"), `status=${deniedPaidFile.status} location=${deniedPaidFile.location}`);
    check("owner can download the paid file", ownerPaidFile.status === 200 && ownerPaidFile.body.includes("synthetic paid content"), `status=${ownerPaidFile.status}`);
    check("download response is an attachment with nosniff", ownerPaidFile.contentDisposition?.startsWith("attachment;") === true && ownerPaidFile.nosniff === "nosniff", ownerPaidFile.contentDisposition ?? "missing headers");
    check("download response does not expose storage path", !ownerPaidFile.body.includes("security-e2e/") && !ownerPaidFile.body.includes("storage/"));
    const hiddenFile = await request(`/files/${ids.hiddenAsset}`, cookies.bob);
    check("hidden post attachment is unavailable even to owner", hiddenFile.status === 307 && hiddenFile.location?.includes("/market"), `status=${hiddenFile.status} location=${hiddenFile.location}`);

    const paidDetail = await request("/post/e2e-security-paid-external", cookies.alice);
    check("paid external URL is not disclosed in public detail", !paidDetail.body.includes("https://example.invalid/private-synthetic-resource"));
    const paidRedirect = await request(`/go/${ids.paidExternal}`, cookies.alice);
    check("paid external redirect requires an accepted order", redirectPath(paidRedirect) === "/post/e2e-security-paid-external", `status=${paidRedirect.status} location=${paidRedirect.location}`);

    console.log("\n[3] Safe file response headers");
    const htmlDownload = await request(`/files/${ids.htmlAsset}`);
    check("HTML marker is served only as attachment", htmlDownload.status === 200 && htmlDownload.contentDisposition?.startsWith("attachment;") === true, `status=${htmlDownload.status} disposition=${htmlDownload.contentDisposition}`);
    check("HTML marker is not MIME-sniffed", htmlDownload.contentType === "text/html" && htmlDownload.nosniff === "nosniff", `type=${htmlDownload.contentType} nosniff=${htmlDownload.nosniff}`);
    check("Unicode download filename is encoded", htmlDownload.contentDisposition?.includes("filename*=UTF-8''") === true && !htmlDownload.contentDisposition.includes("界"));

    console.log("\n[4] Ban and expired-session invalidation");
    const activeBannedUser = await request(`/orders/${ids.bannedOrder}`, cookies.banned);
    check("BannedUser's valid session works before ban", activeBannedUser.status === 200, `status=${activeBannedUser.status}`);
    await prisma.user.update({ where: { id: ids.banned }, data: { status: "BANNED", banReason: "synthetic security test" } });
    const bannedDbStatus = (await prisma.user.findUniqueOrThrow({ where: { id: ids.banned } })).status;
    const bannedAfter = await request(`/orders/${ids.bannedOrder}`, cookies.banned);
    check("existing session loses access after ban", redirectPath(bannedAfter) === "/login", `dbStatus=${bannedDbStatus} status=${bannedAfter.status} location=${bannedAfter.location} redirect=${redirectPath(bannedAfter)} private=${bannedAfter.body.includes("E2E private order")}`);
    const expiredRaw = randomBytes(32).toString("hex");
    await prisma.session.create({ data: { token: tokenHash(expiredRaw), userId: ids.alice, expiresAt: new Date(Date.now() - 60_000) } });
    const expired = await request(`/orders/${ids.privateOrder}`, `lee_session=${expiredRaw}`);
    check("expired session cannot access private order", redirectPath(expired) === "/login", `status=${expired.status} location=${expired.location} redirect=${redirectPath(expired)} private=${expired.body.includes("E2E private order")}`);
  } finally {
    await cleanup();
    await prisma.$disconnect();
  }

  console.log(failures === 0 ? "\nHTTP security checks passed." : `\nHTTP security checks failed: ${failures}`);
  if (failures > 0) process.exitCode = 1;
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
