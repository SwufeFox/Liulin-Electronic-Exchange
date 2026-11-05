# Cloudflare Workers / D1 适配状态

## 本地实现

Worker 构建使用独立的 `prisma/worker/schema.prisma` 和生成目录 `generated/worker-prisma`。Worker schema 与 Node SQLite schema 的 model declarations 由 `npm run db:check:worker` 检查一致；生成 Worker client 时通过 `@prisma/adapter-d1` 将 Wrangler binding `DB` 传给 `PrismaD1`。Node 运行路径继续使用 `node:sqlite`。

Wrangler 的 D1 migrations 目录是 `prisma/worker/migrations`。`0001_init.sql` 由 Worker Prisma schema 生成，用于初始化空库。命令：

```sh
npm run db:generate:worker
npm run db:migrate:worker:generate
npm run db:migrate:worker
```

`db:migrate:worker:generate` 从 Worker Prisma schema 重新生成初始 SQL；`db:migrate:worker` 只执行 `wrangler d1 migrations apply lleex --local`，不会写入远端 D1。生产迁移需要另行审核并显式制定远端流程。

历史 PostgreSQL migration 已移至 `prisma/postgresql-migrations`，不会被 D1 migrations runner 读取。

## Worker 入口与每日预算

`wrangler.jsonc` 的 `main` 指向 `src/worker/index.ts`：进入 Vinext 之前先执行暂停开关、可信 IP、原生限流、URL/请求体上界和 D1 每日预算（`DailyBudget` 表，迁移 `0002`）。`/api/posts/views` 与 `/api/notices` 是随浏览触发的 beacon，按读请求计限流和 `dynamic` 预算；`GET /go/*` 会写下载统计，仍计 `mutation`。参数、失败语义和未覆盖的计费边界见 `docs/cloudflare-cost-controls.md`。

`npm run db:generate:worker` 把 Worker client 生成到 `generated/worker-prisma`，与 `src/lib/db.cloudflare.ts` 的 import 对应，不会覆盖 Node 使用的 `@prisma/client`。

## 重要限制

Prisma ORM 7.10 的 `@prisma/adapter-d1` 与 `PrismaD1` 是 Prisma 官方提供的 D1 adapter。D1 不支持 Prisma 事务；adapter 会把事务边界忽略。Worker 数据层保留 fail-closed guard，防止未来新加的 `$transaction` 写路径被误认为原子。

当前显式 `$transaction` 业务调用已从 Worker 业务路径移除：普通挂牌（含编号、标签、附件）、订单创建/完成/取消及库存/销量联动、举报审核、代课报价、点赞/收藏/评论、浏览去重/计数、下载去重/计数已使用单条条件 SQL 或同一 `D1Database.batch()`。Node SQLite 对同一 helper 仍执行 Prisma 事务。所有 D1 原子写路径还需完成本地并发与端到端验收；Prisma 内部隐式事务及未包在显式 `$transaction` 中的多语句写流程仍需审查，因此目前不能部署承载完整业务。

D1 migration 是从 SQLite schema SQL 建立空库，不包含 `prisma/dev.db` 中的数据。上传文件、R2 binding、Email Service、Worker 运行时兼容性和 bundle 体积也仍需单独验证。不要把本地构建或 migration 当作生产部署验证。

## 验证边界

本次允许的验证仅限静态检查、typecheck、lint、Worker build 和 Wrangler local D1 migration。不得运行 `wrangler deploy`，不得对远端 D1 执行 migration 或 SQL 写入。
