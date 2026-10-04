import "dotenv/config";
import { createHash } from "node:crypto";
import { DatabaseSync } from "node:sqlite";
import path from "node:path";

const databaseUrl = process.env.DATABASE_URL ?? "file:./dev.db";
const raw = databaseUrl.replace(/^file:/, "");
const dbFile = path.isAbsolute(raw)
  ? raw
  : path.resolve(process.cwd(), "prisma", raw);
const db = new DatabaseSync(dbFile);
db.exec("PRAGMA busy_timeout = 5000");

const userColumns = db.prepare('PRAGMA table_info("User")').all();
if (!userColumns.some((column) => column.name === "emailVerifiedAt")) {
  db.exec('ALTER TABLE "User" ADD COLUMN "emailVerifiedAt" DATETIME');
}

const columns = db.prepare('PRAGMA table_info("Report")').all();
if (!columns.some((column) => column.name === "openKey")) {
  db.exec('ALTER TABLE "Report" ADD COLUMN "openKey" TEXT');
}

db.exec("BEGIN IMMEDIATE");
let closedDuplicates = 0;
try {
  // Clear stale keys first so reruns and interrupted upgrades remain safe.
  db.exec('UPDATE "Report" SET "openKey" = NULL WHERE "openKey" IS NOT NULL');
  const rows = db.prepare(`
    SELECT "id", "reporterId", "targetType", "targetId"
    FROM "Report"
    WHERE "status" = 'OPEN' AND "reporterId" IS NOT NULL
    ORDER BY "createdAt" ASC, "id" ASC
  `).all();
  const seen = new Set();
  const keep = db.prepare('UPDATE "Report" SET "openKey" = ? WHERE "id" = ? AND "status" = \'OPEN\'');
  const reject = db.prepare(`
    UPDATE "Report"
    SET "status" = 'REJECTED', "handledAt" = ?,
        "handleNote" = 'Duplicate OPEN report closed during uniqueness migration'
    WHERE "id" = ? AND "status" = 'OPEN'
  `);
  const now = new Date().toISOString();

  for (const row of rows) {
    const tuple = JSON.stringify([row.reporterId, row.targetType, row.targetId]);
    if (seen.has(tuple)) {
      reject.run(now, row.id);
      closedDuplicates += 1;
      continue;
    }
    seen.add(tuple);
    const openKey = createHash("sha256").update(tuple).digest("hex");
    keep.run(openKey, row.id);
  }

  db.exec('CREATE UNIQUE INDEX IF NOT EXISTS "Report_openKey_key" ON "Report"("openKey")');
  db.exec("COMMIT");
} catch (error) {
  db.exec("ROLLBACK");
  throw error;
} finally {
  db.close();
}

console.log(`Report open-key migration complete; duplicate OPEN rows closed: ${closedDuplicates}`);
