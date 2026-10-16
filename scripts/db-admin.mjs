#!/usr/bin/env node
import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";
import path from "node:path";
import { NodeSqliteAdapterFactory } from "../src/lib/node-sqlite-adapter.ts";

const args = process.argv.slice(2);
const options = new Map();
const positionals = [];
for (let i = 0; i < args.length; i++) {
  const item = args[i];
  if (!item.startsWith("--")) {
    positionals.push(item);
    continue;
  }
  const [key, inline] = item.slice(2).split("=", 2);
  options.set(key, inline ?? (args[i + 1]?.startsWith("--") || args[i + 1] === undefined ? true : args[++i]));
}
const [command, action] = positionals;
const value = (name) => options.get(name);
const help = `数据库维护 CLI（写操作默认 dry-run）

用法:
  npm run db:admin -- --target local --db <SQLite路径> users list [--query <用户名或邮箱>]
  npm run db:admin -- --target local --db <SQLite路径> users create --username <名> --display-name <名> --email <邮箱> --password <密码> [--verified]
  npm run db:admin -- --target local --db <SQLite路径> users promote-admin --account <用户名或邮箱> --confirm-role <当前角色>
  npm run db:admin -- --target local --db <SQLite路径> posts list [--status PUBLISHED|HIDDEN|REMOVED]
  npm run db:admin -- --target local --db <SQLite路径> posts set-status --id <帖子ID> --status PUBLISHED|HIDDEN|REMOVED
  npm run db:admin -- --target remote users promote-admin --account <邮箱> --confirm-role <当前角色>
  npm run db:admin -- --target remote posts set-status --id <帖子ID> --status PUBLISHED|HIDDEN|REMOVED

local 写入需 --apply、--confirm-db <同一数据库路径>、--confirm-target <精确目标>；远端永远只展示 SQL，不执行写入。
管理员提权只接受唯一匹配且 emailVerifiedAt 非空的邮箱账号。创建账号密码会出现在进程参数中，请勿复用其他密码。
`;

if (!command || command === "help" || command === "--help" || value("help")) {
  console.log(help);
  process.exit(0);
}
if (command !== "users" && command !== "posts") throw new Error(`未知命令组: ${command}\n${help}`);
const target = value("target");
if (target !== "local" && target !== "remote") throw new Error("必须显式指定 --target local 或 --target remote。");
if (target === "remote") {
  if (value("apply")) throw new Error("安全限制：CLI 禁止所有远端写入；请人工审核并通过独立迁移流程处理。");
  if (command === "users" && action === "promote-admin") {
    const email = String(value("account") || "").trim().toLowerCase();
    if (!email.includes("@")) throw new Error("远端提权只接受精确邮箱 --account。");
    console.log("远端 D1 SQL（只展示，不执行；请先在远端确认邮箱唯一且 verifiedAt 非空）：");
    console.log(`UPDATE User SET role = 'ADMIN' WHERE email = '${email.replaceAll("'", "''")}' AND emailVerifiedAt IS NOT NULL AND role = '${String(value("confirm-role") || "").replaceAll("'", "''")}';`);
    process.exit(0);
  }
  if (command === "posts" && action === "set-status") {
    const id = String(value("id") || "").replaceAll("'", "''");
    const status = String(value("status") || "");
    if (!id || !["PUBLISHED", "HIDDEN", "REMOVED"].includes(status)) throw new Error("需要 --id 且 --status 必须为 PUBLISHED、HIDDEN 或 REMOVED。");
    console.log("远端 D1 SQL（只展示，不执行；请先查询并核实帖子当前状态）：");
    console.log(`UPDATE Post SET status = '${status}'${status === "HIDDEN" ? ", hiddenAt = CURRENT_TIMESTAMP" : status === "PUBLISHED" ? ", hiddenAt = NULL" : ""}, updatedAt = CURRENT_TIMESTAMP WHERE id = '${id}';`);
    process.exit(0);
  }
  throw new Error("远端模式只支持生成提权或帖子状态变更 SQL；远端写入被禁止，查询请使用经审核的只读流程。");
}
const db = value("db");
if (!db) throw new Error("本地模式必须显式指定 --db SQLite 路径。");
if (/^(?:https?|libsql):/i.test(String(db))) throw new Error("local 模式只允许本地 SQLite 文件。");
const dbPath = path.resolve(String(db));
const adapter = new NodeSqliteAdapterFactory({ url: `file:${dbPath.replaceAll("\\", "/")}` });
const prisma = new PrismaClient({ adapter });

function confirmWrite(targetName) {
  if (!value("apply")) {
    console.log(`DRY-RUN: 将对本地数据库 ${dbPath} 执行 ${targetName}。添加 --apply、--confirm-db "${dbPath}" 和 --confirm-target "${targetName}" 才会写入。`);
    return false;
  }
  if (path.resolve(String(value("confirm-db") || "")) !== dbPath) throw new Error(`数据库确认不匹配；目标数据库为 ${dbPath}`);
  if (value("confirm-target") !== targetName) throw new Error(`目标确认不匹配；必须精确提供 --confirm-target "${targetName}"`);
  return true;
}

try {
  if (command === "users" && action === "list") {
    const query = String(value("query") || "").trim();
    const users = await prisma.user.findMany({ where: query ? { OR: [{ username: { contains: query } }, { email: { contains: query } }] } : undefined, select: { id: true, username: true, displayName: true, email: true, emailVerifiedAt: true, role: true, status: true, createdAt: true }, orderBy: { createdAt: "desc" }, take: 100 });
    console.table(users.map((u) => ({ ...u, emailVerifiedAt: u.emailVerifiedAt?.toISOString() ?? null, createdAt: u.createdAt.toISOString() })));
  } else if (command === "users" && action === "promote-admin") {
    const account = String(value("account") || "").trim();
    if (!account) throw new Error("需要 --account 用户名或邮箱。");
    const matches = await prisma.user.findMany({ where: { OR: [{ username: account }, { email: account }] }, select: { id: true, username: true, email: true, role: true, emailVerifiedAt: true }, take: 2 });
    if (matches.length !== 1) throw new Error(`账号必须唯一匹配；找到 ${matches.length} 条记录。`);
    const user = matches[0];
    if (!user.email || !user.emailVerifiedAt) throw new Error("目标账号必须有已验证邮箱（emailVerifiedAt 非空）。");
    if (user.role === "ADMIN") { console.log("账号已经是 ADMIN，无需操作。"); }
    else {
      const writeTarget = `promote-admin:${user.email}`;
      console.log(`目标: ${user.username} <${user.email}>；当前角色: ${user.role}；新角色: ADMIN；数据库: ${dbPath}`);
      if (value("confirm-role") !== user.role) throw new Error(`提权前请核实旧角色，并提供 --confirm-role ${user.role}`);
      if (confirmWrite(writeTarget)) {
        const result = await prisma.user.updateMany({ where: { id: user.id, email: user.email, emailVerifiedAt: { not: null }, role: user.role }, data: { role: "ADMIN" } });
        if (result.count !== 1) throw new Error("账号状态已变化，未执行提权；请重新查询确认。");
        console.log("已将角色更新为 ADMIN。");
      }
    }
  } else if (command === "users" && action === "create") {
    const username = String(value("username") || "").trim();
    const displayName = String(value("display-name") || "").trim();
    const email = String(value("email") || "").trim().toLowerCase();
    const password = String(value("password") || "");
    if (!username || !displayName || !email || password.length < 12) throw new Error("需提供用户名、展示名、邮箱和至少 12 位密码。");
    const writeTarget = `create-user:${username}:${email}`;
    if (confirmWrite(writeTarget)) {
      const exists = await prisma.user.findFirst({ where: { OR: [{ username }, { email }] }, select: { id: true } });
      if (exists) throw new Error("用户名或邮箱已存在。");
      const passwordHash = await bcrypt.hash(password, 12);
      await prisma.user.create({ data: { username, displayName, email, passwordHash, emailVerifiedAt: value("verified") ? new Date() : null, role: "USER" } });
      console.log(`账号 ${username} 已创建（USER）。${value("verified") ? "邮箱标记为已验证。" : "邮箱未验证。"}`);
    } else console.log(`DRY-RUN: 创建普通用户 ${username} <${email}>；邮箱验证=${Boolean(value("verified"))}。`);
  } else if (command === "posts" && action === "list") {
    const status = value("status");
    if (status && !["PUBLISHED", "HIDDEN", "REMOVED"].includes(String(status))) throw new Error("无效状态。");
    const posts = await prisma.post.findMany({ where: status ? { status: String(status) } : undefined, select: { id: true, title: true, kind: true, status: true, author: { select: { username: true } }, updatedAt: true }, orderBy: { updatedAt: "desc" }, take: 100 });
    console.table(posts.map((p) => ({ ...p, author: p.author.username, updatedAt: p.updatedAt.toISOString() })));
  } else if (command === "posts" && action === "set-status") {
    const id = String(value("id") || "");
    const status = String(value("status") || "");
    if (!id || !["PUBLISHED", "HIDDEN", "REMOVED"].includes(status)) throw new Error("需要 --id 且 --status 必须为 PUBLISHED、HIDDEN 或 REMOVED。");
    const post = await prisma.post.findUnique({ where: { id }, select: { id: true, title: true, status: true } });
    if (!post) throw new Error(`找不到帖子 ${id}`);
    const writeTarget = `post:${id}:${post.status}->${status}`;
    console.log(`目标帖子: ${post.title} (${id})；状态: ${post.status} -> ${status}；数据库: ${dbPath}`);
    if (confirmWrite(writeTarget)) {
      const data = { status, ...(status === "HIDDEN" ? { hiddenAt: new Date() } : status === "PUBLISHED" ? { hiddenAt: null } : {}) };
      const result = await prisma.post.updateMany({ where: { id, status: post.status }, data });
      if (result.count !== 1) throw new Error("帖子状态已变化，未执行更新；请重新查询确认。");
      console.log(`帖子状态已更新为 ${status}。`);
    }
  } else throw new Error(`未知操作: ${command} ${action || ""}\n${help}`);
} finally {
  await prisma.$disconnect();
}
