import "dotenv/config";
import { execFileSync } from "node:child_process";
import path from "node:path";
import { PrismaClient } from "@prisma/client";
import { NodeSqliteAdapterFactory } from "../src/lib/node-sqlite-adapter.ts";
import { createOpenReport, moderateOpenReport } from "../src/server/reports.ts";

const raw = (process.env.DATABASE_URL ?? "file:./dev.db").replace(/^file:/, "");
const dbPath = path.isAbsolute(raw) ? raw : path.resolve(process.cwd(), "prisma", raw);
const prisma = new PrismaClient({ adapter: new NodeSqliteAdapterFactory({ url: `file:${dbPath}` }) });
const reporterId = "e2e-report-race-user";
const secondReporterId = "e2e-report-race-second-user";
const moderatorId = "e2e-report-race-admin";
const postId = "e2e-report-race-post";
const legacyTarget = "e2e-report-legacy-target";
const duplicateTarget = "e2e-report-duplicate-target";
const moderationTarget = "e2e-report-moderation-target";
const targetIds = [legacyTarget, duplicateTarget, moderationTarget, postId];
let failures = 0;

function check(label: string, ok: boolean, detail = "") {
  console.log(`  ${ok ? "PASS" : "FAIL"} ${label}${detail ? ` — ${detail}` : ""}`);
  if (!ok) failures += 1;
}

try {
  await prisma.report.deleteMany({
    where: { OR: [{ reporterId: { in: [reporterId, secondReporterId] } }, { targetId: { in: targetIds } }] },
  });
  await prisma.post.deleteMany({ where: { id: postId } });
  for (const [id, username, role] of [
    [reporterId, "e2e_report_race_user", "USER"],
    [secondReporterId, "e2e_report_race_second", "USER"],
    [moderatorId, "e2e_report_race_admin", "ADMIN"],
  ] as const) {
    await prisma.user.upsert({
      where: { id },
      update: { username, displayName: username, role, status: "ACTIVE" },
      create: { id, username, displayName: username, role, passwordHash: "not-a-login-credential" },
    });
  }

  console.log("\n[1] Legacy open-report key migration");
  await prisma.report.create({
    data: {
      id: "e2e-report-legacy-first", targetType: "USER", targetId: legacyTarget,
      reporterId, reason: "SPAM", status: "OPEN", createdAt: new Date("2024-01-01T00:00:00.000Z"),
    },
  });
  await prisma.report.create({
    data: {
      id: "e2e-report-legacy-second", targetType: "USER", targetId: legacyTarget,
      reporterId, reason: "SPAM", status: "OPEN", createdAt: new Date("2024-01-02T00:00:00.000Z"),
    },
  });
  await prisma.$disconnect();
  execFileSync(process.execPath, [path.resolve(process.cwd(), "scripts/migrate-report-open-keys.mjs")], {
    stdio: "inherit",
  });
  const legacyRows = await prisma.report.findMany({
    where: { targetId: legacyTarget },
    orderBy: { createdAt: "asc" },
    select: { id: true, status: true, openKey: true },
  });
  check("migration keeps the oldest legacy report open", legacyRows[0]?.id === "e2e-report-legacy-first" && legacyRows[0].status === "OPEN");
  check("migration closes legacy duplicates and keys the survivor", legacyRows.filter((row) => row.status === "OPEN").length === 1 && Boolean(legacyRows[0]?.openKey));

  console.log("\n[2] Concurrent duplicate submissions");
  const duplicateInput = {
    targetType: "USER",
    targetId: duplicateTarget,
    reporterId,
    reason: "SPAM",
    detail: "concurrent regression fixture",
  };
  const submissions = await Promise.all([
    createOpenReport(duplicateInput),
    createOpenReport(duplicateInput),
  ]);
  const duplicateOpenCount = await prisma.report.count({
    where: { reporterId, targetType: "USER", targetId: duplicateTarget, status: "OPEN" },
  });
  check("only one concurrent submission is accepted", submissions.filter(Boolean).length === 1);
  check("database contains exactly one open report", duplicateOpenCount === 1, `${duplicateOpenCount} rows`);

  console.log("\n[3] Concurrent moderation decisions");
  const moderationInput = {
    targetType: "USER",
    targetId: moderationTarget,
    reporterId,
    reason: "SPAM",
    detail: "moderation race fixture",
  };
  check("moderation fixture created", await createOpenReport(moderationInput));
  const moderationReport = await prisma.report.findFirstOrThrow({
    where: { reporterId, targetId: moderationTarget, status: "OPEN" },
    select: { id: true },
  });
  const decisions = await Promise.all([
    moderateOpenReport(moderationReport.id, "DISMISS", moderatorId),
    moderateOpenReport(moderationReport.id, "HIDE", moderatorId),
  ]);
  const afterDecision = await prisma.report.findUniqueOrThrow({
    where: { id: moderationReport.id },
    select: { status: true, openKey: true, handledById: true },
  });
  check("only one stale moderation request claims the report", decisions.filter(Boolean).length === 1);
  check("handled report releases its open key", afterDecision.openKey === null && afterDecision.handledById === moderatorId);
  check("report ends in one terminal moderation state", ["REJECTED", "RESOLVED"].includes(afterDecision.status));
  check("a later report is allowed after resolution", await createOpenReport(moderationInput));

  console.log("\n[4] Post status cannot be downgraded by concurrent reports");
  const maxSeq = (await prisma.post.aggregate({ _max: { seq: true } }))._max.seq ?? 0;
  await prisma.post.create({
    data: {
      id: postId,
      seq: maxSeq + 1,
      slug: "e2e-report-race-post",
      kind: "RESOURCE",
      title: "E2E report moderation target",
      summary: "Synthetic post for moderation state regression.",
      authorId: reporterId,
      resourceType: "NOTE",
      license: "ORIGINAL",
      status: "PUBLISHED",
    },
  });
  const postReportInput = {
    targetType: "POST",
    targetId: postId,
    postId,
    reporterId,
    reason: "SPAM",
  };
  const secondPostReportInput = { ...postReportInput, reporterId: secondReporterId };
  check("first independent post report created", await createOpenReport(postReportInput));
  check("second reporter can report the same post", await createOpenReport(secondPostReportInput));
  const postReports = await prisma.report.findMany({
    where: { targetId: postId, status: "OPEN" },
    select: { id: true },
  });
  const postDecisions = await Promise.all([
    moderateOpenReport(postReports[0]!.id, "HIDE", moderatorId),
    moderateOpenReport(postReports[1]!.id, "REMOVE", moderatorId),
  ]);
  const postAfterModeration = await prisma.post.findUniqueOrThrow({
    where: { id: postId },
    select: { status: true },
  });
  check("both independent report decisions complete", postDecisions.every(Boolean));
  check("remove is terminal against a concurrent hide", postAfterModeration.status === "REMOVED", postAfterModeration.status);
} finally {
  await prisma.report.deleteMany({
    where: { OR: [{ reporterId: { in: [reporterId, secondReporterId] } }, { targetId: { in: targetIds } }] },
  });
  await prisma.post.deleteMany({ where: { id: postId } });
  await prisma.user.deleteMany({ where: { id: { in: [reporterId, secondReporterId, moderatorId] } } });
  await prisma.$disconnect();
}

console.log(failures === 0 ? "\nReport concurrency checks passed." : `\nReport concurrency checks failed: ${failures}`);
if (failures > 0) process.exitCode = 1;
