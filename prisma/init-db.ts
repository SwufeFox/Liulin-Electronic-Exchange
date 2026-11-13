import "dotenv/config";
import { DatabaseSync } from "node:sqlite";
import { mkdirSync, readFileSync } from "node:fs";
import path from "node:path";

const databaseUrl = process.env.DATABASE_URL ?? "file:./dev.db";
const raw = databaseUrl.replace(/^file:/, "");
const dbFile = path.isAbsolute(raw)
  ? raw
  : path.resolve(process.cwd(), "prisma", raw);

mkdirSync(path.dirname(dbFile), { recursive: true });

const db = new DatabaseSync(dbFile);
db.exec("PRAGMA journal_mode = WAL");
db.exec(readFileSync(path.resolve(process.cwd(), "prisma/schema.sql"), "utf8"));

function ensureColumn(table: string, column: string, ddl: string) {
  const columns = db.prepare(`PRAGMA table_info("${table}")`).all() as Array<{
    name: string;
  }>;
  if (!columns.some((item) => item.name === column)) {
    db.exec(`ALTER TABLE "${table}" ADD COLUMN ${ddl}`);
  }
}

ensureColumn("User", "reputation", '"reputation" INTEGER NOT NULL DEFAULT 0');
ensureColumn("Post", "seq", '"seq" INTEGER');
ensureColumn("Post", "goodsCondition", '"goodsCondition" TEXT');
ensureColumn("Post", "coverImageUrl", '"coverImageUrl" TEXT');
ensureColumn("Post", "location", '"location" TEXT');
ensureColumn("Post", "tradeMethod", '"tradeMethod" TEXT');
ensureColumn("Post", "stock", '"stock" INTEGER NOT NULL DEFAULT 1');
ensureColumn("Post", "shippingFeeCents", '"shippingFeeCents" INTEGER NOT NULL DEFAULT 0');
ensureColumn("Post", "salesCount", '"salesCount" INTEGER NOT NULL DEFAULT 0');
// 代课是独立市场：kind = SUBSTITUTE 的挂牌带自己的时段/方向字段。
ensureColumn("Post", "subSide", '"subSide" TEXT');
ensureColumn("Post", "subSlotId", '"subSlotId" TEXT');
ensureColumn("Post", "subDate", '"subDate" TEXT');
ensureColumn("Post", "subPeriods", '"subPeriods" INTEGER');
ensureColumn("Order", "acceptedAt", '"acceptedAt" DATETIME');
ensureColumn("Order", "buyerCompletedAt", '"buyerCompletedAt" DATETIME');
ensureColumn("Order", "sellerCompletedAt", '"sellerCompletedAt" DATETIME');
ensureColumn("User", "notifyEmail", '"notifyEmail" TEXT');
ensureColumn("User", "notifyEmailVerifiedAt", '"notifyEmailVerifiedAt" DATETIME');
ensureColumn("User", "notifyEmailConfirmationSentAt", '"notifyEmailConfirmationSentAt" DATETIME');
ensureColumn("User", "notifyBrowser", '"notifyBrowser" INTEGER NOT NULL DEFAULT 0');
ensureColumn("User", "notifyEmailOn", '"notifyEmailOn" INTEGER NOT NULL DEFAULT 0');
ensureColumn("Post", "direction", `"direction" TEXT NOT NULL DEFAULT 'SELL'`);

// 老库补号：按创建时间（同一时刻按 id）给出 1..N 的挂牌编号，再建唯一索引。
// 唯一索引必须等补号之后才能建，否则既有行全为 NULL 也能建，但新行就没法保证唯一。
db.exec(`
  UPDATE "Post" SET "seq" = (
    SELECT COUNT(*) FROM "Post" AS older
    WHERE older."createdAt" < "Post"."createdAt"
       OR (older."createdAt" = "Post"."createdAt" AND older."id" <= "Post"."id")
  ) WHERE "seq" IS NULL
`);
db.exec('CREATE UNIQUE INDEX IF NOT EXISTS "Post_seq_key" ON "Post"("seq")');
// 代课索引必须等补列之后再建：老库原本没有这两列。
db.exec(
  'CREATE INDEX IF NOT EXISTS "Post_subDate_subSlotId_idx" ON "Post"("subDate", "subSlotId")',
);

db.close();

console.log(`SQLite schema applied to ${dbFile}`);