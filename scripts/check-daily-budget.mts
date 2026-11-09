import { createHash } from "node:crypto";
import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { registerHooks } from "node:module";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import { buildDailyBudgetStatement, reserveD1DailyBudget } from "../src/lib/daily-budget";
import { EmailBudgetExceededError } from "../src/lib/daily-budget";
import { signNotifyEmailToken } from "../src/lib/notice-token";

// 数据库使用临时目录；两个外部邮件服务仅记录调用，不向外发送。
const temporaryRoot = path.resolve(".alma");
mkdirSync(temporaryRoot, { recursive: true });
const directory = mkdtempSync(path.join(temporaryRoot, "lleex-budget-"));
try {
const databasePath = path.join(directory, "test.db");
process.env.DATABASE_URL = `file:${databasePath}`;
process.env.DAILY_EMAIL_LIMIT = "3";
process.env.SMTP_HOST = "smtp.invalid";
process.env.SMTP_USER = "test";
process.env.SMTP_PASS = "test";
process.env.SMTP_FROM = "test@example.invalid";
process.env.NEXT_PUBLIC_REGISTRATION_OPEN = "true";
process.env.NODE_ENV = "test";

const state = {
  smtp: 0,
  cloudflare: 0,
  failSend: false,
  binding: true,
  cookie: "budget-test-session",
};
(globalThis as typeof globalThis & { __mailBudgetTest?: typeof state }).__mailBudgetTest = state;
const hooks = registerHooks({
  resolve(specifier, context, nextResolve) {
    let source: string | undefined;
    if (specifier === "nodemailer") {
      source = `export default { createTransport() { return { async sendMail() {
        const s = globalThis.__mailBudgetTest; s.smtp++;
        if (s.failSend) throw new Error('SMTP unavailable');
      } }; } };`;
    } else if (specifier === "@/lib/runtime-env") {
      source = `export const IS_PRODUCTION = false;
        export const readRuntimeEnv = name => process.env[name];
        export const readRuntimeBinding = name => name === 'EMAIL' && globalThis.__mailBudgetTest.binding ? {
          async send() { const s = globalThis.__mailBudgetTest; s.cloudflare++;
            if (s.failSend) throw new Error('Email unavailable'); }
        } : undefined;`;
    } else if (specifier === "next/navigation") {
      source = "export const redirect = () => { throw new Error('unexpected redirect'); };";
    } else if (specifier === "next/headers") {
      source = "export const cookies = async () => ({ get: () => ({ value: globalThis.__mailBudgetTest.cookie }) });";
    }
    return source === undefined ? nextResolve(specifier, context) : {
      url: `data:text/javascript,${encodeURIComponent(source)}`,
      shortCircuit: true,
    };
  },
});

const sqlite = new DatabaseSync(databasePath);
sqlite.exec(readFileSync(new URL("../prisma/worker/migrations/0001_init.sql", import.meta.url), "utf8"));
sqlite.exec(readFileSync(new URL("../prisma/schema.sql", import.meta.url), "utf8"));
// 验证 D1 增量迁移可重复应用，不依赖首次建库。
const migration = readFileSync(new URL("../prisma/worker/migrations/0002_daily_budget.sql", import.meta.url), "utf8");
sqlite.exec(migration);
sqlite.exec(migration);
sqlite.exec(readFileSync(new URL("../prisma/worker/migrations/0003_notify_email_cooldown.sql", import.meta.url), "utf8"));
const { prisma, runAtomicSqlBatch } = await import("../src/lib/db");
const { env } = await import("../src/lib/env");
const smtp = await import("../src/server/mail");
const cloudflare = await import("../src/server/mail.cloudflare");
const { emitNotice } = await import("../src/server/notices");
const { registerAction, loginAction, resendRegistrationConfirmationAction, confirmRegistrationAction } = await import("../src/app/actions/auth");
const { saveNotifyEmailAction, confirmNotifyEmailAction } = await import("../src/app/actions/notices");
const now = new Date("2026-10-23T23:59:59Z");
const d1 = {
  prepare(sql: string) {
    return {
      bind(...params: (string | number)[]) {
        return {
          async run() {
            const result = sqlite.prepare(sql).run(...params);
            return { meta: { changes: Number(result.changes) } };
          },
        };
      },
    };
  },
};
const mail = { to: "recipient@example.invalid", subject: "预算测试", text: "test" };

try {
  const reservations = await Promise.all(Array.from({ length: 150 }, () =>
    reserveD1DailyBudget(d1, "dynamic", 100, now)));
  assert.equal(reservations.filter(Boolean).length, 100);
  assert.equal(await reserveD1DailyBudget(d1, "dynamic", 99, now), false);
  assert.equal(await reserveD1DailyBudget(d1, "dynamic", 101, now), true);
  assert.equal(await reserveD1DailyBudget(d1, "dynamic", 101, now), false);
  assert.equal(await reserveD1DailyBudget(d1, "mutation", 1, now), true);
  assert.equal(await reserveD1DailyBudget(d1, "mutation", 1, now), false);
  for (let day = 24; day <= 30; day++) {
    assert.equal(await reserveD1DailyBudget(d1, "dynamic", 1, new Date(`2026-10-${day}T00:00:00Z`)), true);
    assert.equal(await reserveD1DailyBudget(d1, "dynamic", 1, new Date(`2026-10-${day}T23:59:59Z`)), false);
  }
  assert.equal(await reserveD1DailyBudget(d1, "dynamic", 100, now), false);
  assert.equal(sqlite.prepare('SELECT COUNT(*) AS n FROM "DailyBudget"').get()?.n, 2);
  console.log("PASS: 条件 UPSERT 限额、UTC 跨日、旧日期拒绝、固定行数");

  // 同一条 statement 经实际 Node Prisma 适配器执行。
  const statement = buildDailyBudgetStatement("email", 3, now)!;
  const nodeReservations = await Promise.all(Array.from({ length: 12 }, async () =>
    (await runAtomicSqlBatch([statement]))[0]));
  assert.equal(nodeReservations.filter((changes) => changes === 1).length, 3);
  sqlite.exec('DELETE FROM "DailyBudget" WHERE "key" = \'email\'');
  console.log("PASS: Node Prisma 并发预留最多成功 3 次");

  assert.equal(smtp.mailConfigured(), true);
  assert.equal(cloudflare.mailConfigured(), true);
  const originalFrom = env.smtp!.from;
  env.smtp!.from = " ";
  assert.equal(smtp.mailConfigured(), false);
  await assert.rejects(smtp.sendTextMail(mail));
  env.smtp!.from = originalFrom;
  const mutableEnv = env as unknown as { mailFrom: string | undefined; dailyEmailLimit: number };
  mutableEnv.mailFrom = " ";
  assert.equal(cloudflare.mailConfigured(), false);
  await assert.rejects(cloudflare.sendTextMail(mail));
  mutableEnv.mailFrom = originalFrom;
  state.binding = false;
  assert.equal(cloudflare.mailConfigured(), false);
  state.binding = true;
  assert.equal(sqlite.prepare('SELECT COUNT(*) AS n FROM "DailyBudget" WHERE "key" = \'email\'').get()?.n, 0);

  await smtp.sendTextMail(mail);
  await cloudflare.sendTextMail(mail);
  state.failSend = true;
  await assert.rejects(smtp.sendTextMail(mail), /SMTP unavailable/);
  state.failSend = false;
  const rejected = await Promise.allSettled([smtp.sendTextMail(mail), cloudflare.sendTextMail(mail)]);
  assert(rejected.every((result) => result.status === "rejected" && result.reason instanceof EmailBudgetExceededError));
  assert.equal(state.smtp, 2);
  assert.equal(state.cloudflare, 1);
  assert.equal(sqlite.prepare('SELECT "used" FROM "DailyBudget" WHERE "key" = \'email\'').get()?.used, 3);
  for (const invalid of [0, NaN, -1, Infinity]) {
    mutableEnv.dailyEmailLimit = invalid;
    await assert.rejects(smtp.sendTextMail(mail), EmailBudgetExceededError);
    await assert.rejects(cloudflare.sendTextMail(mail), EmailBudgetExceededError);
  }
  mutableEnv.dailyEmailLimit = 3;
  console.log("PASS: 两邮件通道共用额度、先预留后发送、失败不退款、缺发件人不消耗额度");

  const user = await prisma.user.create({ data: {
    username: "noticeuser", displayName: "测试", passwordHash: "unused",
    notifyEmail: mail.to, notifyEmailVerifiedAt: new Date(), notifyEmailOn: true, notifyBrowser: true,
  } });
  const logs: unknown[][] = [];
  const originalError = console.error;
  console.error = (...args: unknown[]) => { logs.push(args); };
  try {
    for (let index = 0; index < 5; index++) {
      await emitNotice({ userId: user.id, kind: "ORDER_MESSAGE", title: "test", body: "test", href: "/orders" });
    }
  } finally {
    console.error = originalError;
  }
  const notices = await prisma.notice.findMany({ where: { userId: user.id } });
  assert.equal(notices.length, 5);
  assert(notices.every((notice) => notice.wantBrowser && !notice.emailedAt && notice.emailError === new EmailBudgetExceededError().message));
  assert.equal(logs.length, 0);
  assert.equal(state.smtp + state.cloudflare, 3);
  console.log("PASS: 耗尽后 5 条站内通知全部保存，邮件调用 0 次，console.error 0 次");

  const old = new Date(Date.now() - 8 * 86400000);
  const createUser = (username: string, email: string, extra = {}) => prisma.user.create({ data: {
    username, email, displayName: "测试", passwordHash: "unused", createdAt: old, ...extra,
  } });
  const byName = await createUser("reclaim", "oldname@example.invalid");
  const byEmail = await createUser("oldemail", "reclaim@example.invalid");
  const unrelated = await createUser("unrelated", "unrelated@example.invalid");
  const form = (username: string, email: string) => {
    const result = new FormData();
    for (const [key, value] of Object.entries({ username, email, displayName: "测试", password: "test-password-123" })) result.set(key, value);
    return result;
  };
  console.error = (...args: unknown[]) => { logs.push(args); };
  try {
    const result = await registerAction({}, form("reclaim", "reclaim@example.invalid"));
    assert.equal(result.error, new EmailBudgetExceededError().message, logs.flat().map(String).join("\n"));
  } finally {
    console.error = originalError;
  }
  assert.equal(await prisma.user.count({ where: { id: { in: [byName.id, byEmail.id] } } }), 0);
  assert.equal(await prisma.user.count({ where: { id: unrelated.id } }), 1);
  assert.equal(logs.length, 0);

  for (const [index, extra] of [
    { emailVerifiedAt: new Date() }, { role: "ADMIN" }, { status: "BANNED" },
    { createdAt: new Date() }, { notices: { create: { kind: "TEST", title: "test", body: "test", href: "/" } } },
  ].entries()) {
    const username = `protected${index}`;
    const existing = await createUser(username, `${username}@example.invalid`, extra);
    const result = await registerAction({}, form(username, `new${index}@example.invalid`));
    assert.equal(result.fieldErrors?.username, "这个用户名已经被注册了");
    assert.equal(await prisma.user.count({ where: { id: existing.id } }), 1);
  }
  const emailDuplicate = await registerAction({}, form("newusername", "unrelated@example.invalid"));
  // 无业务关联的过期待验证邮箱可回收；重复保护另由已验证邮箱验证。
  assert.equal(emailDuplicate.error, new EmailBudgetExceededError().message);
  const verifiedDuplicate = await registerAction({}, form("freshusername", "protected0@example.invalid"));
  assert.equal(verifiedDuplicate.fieldErrors?.email, "这个邮箱已经被注册了");
  await assert.rejects(createUser("protected0", "unique@example.invalid"), (error: unknown) =>
    error !== null && typeof error === "object" && "code" in error && error.code === "P2002");
  console.log("PASS: 仅清理两个命中 ID；无关用户、已验证/新建/管理/封禁/业务关联账户保留；重复检查与数据库唯一约束保留");

  // 用 SQLite 触发器记录实际落库的 User 写入，重放不能只检查返回值。
  sqlite.exec(`CREATE TABLE "UserWriteAudit" ("id" TEXT);
    CREATE TRIGGER "audit_user_update" AFTER UPDATE ON "User" BEGIN
      INSERT INTO "UserWriteAudit" VALUES (NEW.id);
    END;`);
  const resetAudit = () => sqlite.exec('DELETE FROM "UserWriteAudit"');
  const writes = () => Number(sqlite.prepare('SELECT COUNT(*) AS n FROM "UserWriteAudit"').get()!.n);
  for (const [confirm, addressKey, verifiedKey] of [
    [confirmRegistrationAction, "email", "emailVerifiedAt"],
    [confirmNotifyEmailAction, "notifyEmail", "notifyEmailVerifiedAt"],
  ] as const) {
    const target = await createUser(`confirm_${addressKey}`, `${addressKey}@example.invalid`, {
      notifyEmail: `${addressKey}@example.invalid`,
    });
    const purpose = addressKey === "email" ? "register" : "notify";
    const token = signNotifyEmailToken(
      { uid: target.id, email: `${addressKey}@example.invalid`, purpose },
      env.authSecret,
    );
    resetAudit();
    const confirmations = await Promise.all(Array.from({ length: 8 }, () => confirm(token)));
    assert(confirmations.every((result) => result.ok));
    assert.equal(writes(), 1);
    resetAudit();
    for (let replay = 0; replay < 5; replay++) assert.equal((await confirm(token)).ok, true);
    assert.equal(writes(), 0);
    const verifiedAt = (await prisma.user.findUniqueOrThrow({ where: { id: target.id } }))[verifiedKey];
    assert(verifiedAt);
    await prisma.user.update({ where: { id: target.id }, data: { [addressKey]: "changed@example.invalid", [verifiedKey]: null } });
    resetAudit();
    assert((await confirm(token)).error);
    assert.equal(writes(), 0);

    // 在第一次读取后、条件更新前改地址，确认不得验证新地址。
    await prisma.user.update({ where: { id: target.id }, data: { [addressKey]: `${addressKey}@example.invalid` } });
    sqlite.exec(`CREATE TRIGGER "race_email_change" BEFORE UPDATE OF "${verifiedKey}" ON "User"
      WHEN OLD.id = '${target.id}' AND NEW."${verifiedKey}" IS NOT NULL BEGIN
        UPDATE "User" SET "${addressKey}" = 'raced@example.invalid' WHERE id = OLD.id;
        SELECT RAISE(IGNORE);
      END;`);
    assert((await confirm(token)).error);
    sqlite.exec('DROP TRIGGER "race_email_change"');
    assert.equal((await prisma.user.findUniqueOrThrow({ where: { id: target.id } }))[verifiedKey], null);

    // 条件更新未命中但另一个请求已完成验证，应重读后返回成功。
    await prisma.user.update({ where: { id: target.id }, data: { [addressKey]: `${addressKey}@example.invalid` } });
    sqlite.exec(`CREATE TRIGGER "race_email_success" BEFORE UPDATE OF "${verifiedKey}" ON "User"
      WHEN OLD.id = '${target.id}' AND OLD."${verifiedKey}" IS NULL BEGIN
        UPDATE "User" SET "${verifiedKey}" = NEW."${verifiedKey}" WHERE id = OLD.id;
        SELECT RAISE(IGNORE);
      END;`);
    assert.equal((await confirm(token)).ok, true);
    sqlite.exec('DROP TRIGGER "race_email_success"');
  }
  console.log("PASS: 两类确认并发只落库 1 次、重放写 0；读取后邮箱变化拒绝，并发成功重读正确");

  const notifyUser = await createUser("cooldown_user", "cooldown@example.invalid");
  await prisma.session.create({ data: {
    userId: notifyUser.id,
    token: createHash("sha256").update(`${state.cookie}:${env.authSecret}`).digest("hex"),
    expiresAt: new Date(Date.now() + 86400000),
  } });
  const notifyForm = (email: string, on = false) => {
    const data = new FormData();
    data.set("notifyEmail", email);
    if (on) data.set("notifyEmailOn", "on");
    return data;
  };
  mutableEnv.dailyEmailLimit = 100;
  sqlite.exec('DELETE FROM "DailyBudget"');
  const beforeConcurrent = state.smtp;
  const sends = await Promise.all(Array.from({ length: 16 }, (_, index) =>
    saveNotifyEmailAction({}, notifyForm(`cooldown${index}@example.invalid`))));
  assert.equal(state.smtp - beforeConcurrent, 1);
  assert.equal(sends.filter((result) => result.ok).length, 1);
  const claimedUser = await prisma.user.findUniqueOrThrow({ where: { id: notifyUser.id } });
  assert(claimedUser.notifyEmailConfirmationSentAt);
  // 冷却只限制发信：新地址照常保存，但不会发出第二封确认信，也不重置冷却。
  const bypass = await saveNotifyEmailAction({}, notifyForm("bypass@example.invalid"));
  assert.equal(bypass.ok, true);
  assert.match(String(bypass.message), /60 秒/);
  assert.equal((await prisma.user.findUniqueOrThrow({ where: { id: notifyUser.id } })).notifyEmail, "bypass@example.invalid");
  assert.equal((await saveNotifyEmailAction({}, notifyForm(""))).ok, true);
  const afterClear = await saveNotifyEmailAction({}, notifyForm("afterclear@example.invalid"));
  assert.equal(afterClear.ok, true);
  assert.equal((await prisma.user.findUniqueOrThrow({ where: { id: notifyUser.id } })).notifyEmail, "afterclear@example.invalid");
  assert.equal(state.smtp - beforeConcurrent, 1);
  assert.equal((await prisma.user.findUniqueOrThrow({ where: { id: notifyUser.id } })).notifyEmailConfirmationSentAt?.getTime(), claimedUser.notifyEmailConfirmationSentAt.getTime());
  assert.equal((await saveNotifyEmailAction({}, notifyForm(""))).ok, true);
  resetAudit();
  assert.equal((await saveNotifyEmailAction({}, notifyForm(""))).ok, true);
  assert.equal(writes(), 0);
  await prisma.user.update({ where: { id: notifyUser.id }, data: {
    notifyEmailConfirmationSentAt: new Date(Date.now() - 60_001),
  } });
  assert.equal((await saveNotifyEmailAction({}, notifyForm("aftercooldown@example.invalid"))).ok, true);
  assert.equal(state.smtp - beforeConcurrent, 2);
  await prisma.user.update({ where: { id: notifyUser.id }, data: {
    notifyEmailVerifiedAt: new Date(), notifyEmailOn: true,
  } });
  resetAudit();
  assert.equal((await saveNotifyEmailAction({}, notifyForm("aftercooldown@example.invalid", true))).ok, true);
  assert.equal(writes(), 0);
  console.log("PASS: 16 个并发改地址只发 1 封；换地址/清空不绕过冷却；60 秒后可发；无变化设置写 0");

  // 真实 SQLite 中移走预算表，两个通道均必须在外部调用前失败。
  const beforeUnavailable = state.smtp + state.cloudflare;
  sqlite.exec('ALTER TABLE "DailyBudget" RENAME TO "UnavailableDailyBudget"');
  await assert.rejects(smtp.sendTextMail(mail));
  await assert.rejects(cloudflare.sendTextMail(mail));
  assert.equal(state.smtp + state.cloudflare, beforeUnavailable);
  sqlite.exec('ALTER TABLE "UnavailableDailyBudget" RENAME TO "DailyBudget"');

  // User 表不可用时，超长登录/重发仍在数据库与 bcrypt 前返回校验错误。
  sqlite.exec('ALTER TABLE "User" RENAME TO "UnavailableUser"');
  try {
    for (const [account, password] of [["a".repeat(121), "validpassword"], ["valid@example.invalid", "a".repeat(73)]]) {
      const data = new FormData();
      data.set("account", account);
      data.set("email", account);
      data.set("password", password);
      assert.equal((await loginAction({}, data)).error, "请输入用户名 / 邮箱和密码。");
      assert.equal((await resendRegistrationConfirmationAction({}, data)).error, "请输入有效邮箱和注册时使用的密码。");
    }
    await assert.rejects(saveNotifyEmailAction({}, notifyForm("dbdown@example.invalid")));
    await assert.rejects(confirmRegistrationAction(signNotifyEmailToken({ uid: notifyUser.id, email: notifyUser.email!, purpose: "register" }, env.authSecret)));
    assert.equal(state.smtp + state.cloudflare, beforeUnavailable);
  } finally {
    sqlite.exec('ALTER TABLE "UnavailableUser" RENAME TO "User"');
  }
  console.log("PASS: SQLite 预算表/User 表不可用时外部发信调用 0；超长登录和重发在访问 User 前拒绝");
} finally {
  await prisma.$disconnect();
  sqlite.close();
  hooks.deregister();
  delete (globalThis as typeof globalThis & { __mailBudgetTest?: typeof state }).__mailBudgetTest;
}
} finally {
  rmSync(directory, { recursive: true, force: true });
}
