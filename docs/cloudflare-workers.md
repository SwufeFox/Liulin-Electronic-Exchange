# Cloudflare Workers 部署状态

## 当前状态：Vinext 构建可通过，应用尚不能部署运行

仓库已有 Vinext + `@cloudflare/vite-plugin` 配置。2026-10-12 本地执行 `vinext check` 报告 98% 兼容（21 项支持、1 项部分支持、0 项 Next API 问题），`npm run build:vinext` 也成功生成 Worker bundle。**这只验证框架 API 扫描和打包，不代表业务代码能在 Worker 运行。** Vinext 目前仍为 beta；构建将 `/admin`、`/eura`、`/help/email` 标记为无法静态判断的路由。

当前仍不要运行 `npm run deploy:vinext`，也不要把构建成功或 dry run 当作部署验证。项目实际依赖与部署运行时之间还有这些缺口：

- Node 的默认 Prisma client 仍通过自定义 `NodeSqliteAdapterFactory` 连接本地 `node:sqlite` 文件。Vinext Worker build 已切到独立 PostgreSQL Prisma client，但当前 `wrangler.jsonc` 尚无 `HYPERDRIVE` binding，Worker 查询会明确报缺少 binding；PostgreSQL schema 也尚未应用，现有 SQLite 数据尚未迁移。Workers 的 `node:fs` 是内存虚拟文件系统，不能承载持久数据库或上传文件。
- Prisma D1 adapter 虽可用于 Worker，但当前应用在社交、订单、挂牌、浏览记录、举报和代课等 11 个关键写入流程中使用交互式 `$transaction`。Prisma 对 D1 的说明指出这些事务会被忽略、各语句独立执行；直接换 D1 会破坏现有原子性。若选 D1，必须先将关键写流程重写为 D1 `batch()` 等原子操作并逐条验证。
- 订单、库存等业务依赖交互事务。Worker 侧现在使用 PostgreSQL + Cloudflare Hyperdrive + Prisma `@prisma/adapter-pg`；普通 Prisma 操作创建独立 client，11 个 `$transaction(async tx => ...)` 回调各自在单一 client 内执行并断开。这个路径已通过 build/typecheck/dry run，但尚未对真实 PostgreSQL/Hyperdrive 验证事务、连接关闭和并发行为。
- 上传、授权下载和删除已抽象为存储接口：Node 继续用本地目录，Worker 使用 `UPLOADS` R2 adapter。当前 `wrangler.jsonc` 尚未绑定具体 bucket；Worker 缺少 binding 时会拒绝文件操作，不会退回临时文件系统。
- 邮件已拆分运行时实现：Node 继续用 Nodemailer，Worker 使用 `EMAIL` `send_email` binding，Wrangler 已声明该 binding。部署前仍需验证 Cloudflare Email Service 发件域，并设置 `SMTP_FROM`。
- `src/lib/env.ts` 仍有 Node 路径逻辑用于 SQLite 配置；Worker 文件路径已不经过它。`node:crypto` 和其他 Node 兼容 API 还需在实际 Worker 运行时核对，不能仅凭 `nodejs_compat` 假设全部可用。

Vinext 的兼容扫描没有发现上述业务资源问题，因此不能把它的 98% 结果解读为 98% 的应用功能可部署。

## 本地诊断结果与构建注意事项

已执行：

```sh
npx vinext check
npm run build:vinext
npx wrangler deploy --dry-run --config dist/server/wrangler.json
```

三条检查均成功。Wrangler dry run 打包了 Worker，列出 `EMAIL` 与 `ASSETS` bindings；没有配置数据库或 R2 binding，因此它不验证数据库查询、文件上传或邮件发送，更不是生产部署。dry run 报告总上传 11,789 KiB、gzip 后 3,988 KiB；这超过 Cloudflare [Workers 计划限制](https://developers.cloudflare.com/workers/platform/limits/)中免费计划的 3 MiB 限制，实际部署前需确认账户计划，可能需要付费计划或进一步缩小 bundle。扫描报告唯一的 Next 配置部分支持项是 `reactStrictMode` 对 App Router 的处理；生产构建有少量路由分类未知和打包器提示。未创建远端资源或执行生产数据库迁移。

Vinext CLI 会把本地 `.env` 变量写入 `dist/server/.dev.vars`，供后续 `wrangler dev` 读取；因此 `build:vinext` 会保留该文件以支持本地调试。该文件位于被 Git 忽略的 `dist/` 下。分享或发布构建产物前，先运行 `npm run clean:vinext:dev-vars`；生产密钥应通过 Worker secrets/bindings 配置。

## 建议实施顺序

1. **配置 PostgreSQL + Hyperdrive。** Worker database adapter 已实现；创建 PostgreSQL 数据库和 Hyperdrive，并把账号生成的 `HYPERDRIVE` ID 加入 Wrangler binding。
2. **核对 schema 并迁移数据。** 检查 SQLite 与 PostgreSQL schema parity，生成并审核 PostgreSQL migration；备份 SQLite 数据后转换导入。验证并发下单、库存变化、订单完成/取消、举报审核、浏览计数和社交贡献流程的一致性。
3. **配置 R2 bucket。** 文件接口已实现；创建 bucket 并添加 `UPLOADS` binding 后，验证未授权下载、上传失败、对象缺失和 25 MiB 限制。
4. **配置邮件发件域。** Worker `EMAIL` adapter 与 binding 已实现；验证 Cloudflare Email Service 的发件域、`SMTP_FROM`、注册确认、重发冷却与站内提示邮件。
5. **审查 Worker 运行时与密钥。** 清理对持久本机路径的假设，核对 `node:crypto`、环境变量和 Prisma 连接生命周期；确保构建产物不含 `.dev.vars` 或生产密钥。
6. **本地 Worker 冒烟和完整业务验证。** 用 `wrangler dev` 验证注册→收信→验证→登录、挂牌、文件上传/下载、订单和管理流程；完成后再配置真实资源与部署教程。

部署命令、D1/R2/Hyperdrive IDs、发件域和生产 secret 都依赖用户自己的 Cloudflare/数据库账户。仓库准备完后再配置这些远端资源；当前没有创建或修改任何远端资源。

在上述条件完成前，受支持的生产部署方式见仓库根目录 `AGENTS.md` 的 Node 部署章节；邮箱接入见 [邮箱验证与邮件提示](./email-service.md)。

## PostgreSQL via account-specific Hyperdrive (prepared, not live-verified)

The Worker build now resolves database imports to `src/lib/db.cloudflare.ts`. Prisma ORM v7 documents `pg` with its driver adapter as a Cloudflare Workers-compatible route, and Cloudflare documents Hyperdrive for PostgreSQL; this supports the driver/network choice, but does not validate this application's transaction lifecycle. The adapter reads the `HYPERDRIVE` binding, creates a Prisma PostgreSQL client for each model operation, and disconnects it after the operation. Each interactive `$transaction(async tx => ...)` uses one client for its full callback and disconnects after commit or rollback. This avoids sharing sockets across requests, but pages with many parallel Prisma calls open multiple short-lived clients; measure this against a live database before production traffic. Existing `Promise.all` callsites may run separate clients concurrently; there are no array transactions.

The main `prisma/schema.prisma` remains SQLite for Node development. `prisma/worker/schema.prisma` is the PostgreSQL counterpart. The build checks exact model-definition parity before generating its client. Generate that client with:

```sh
npm run db:generate:worker
```

Provision PostgreSQL in your own Cloudflare account and create a Hyperdrive configuration targeting it. The initial PostgreSQL schema migration is prepared at `prisma/worker/migrations/0001_init/migration.sql`; set `WORKER_DATABASE_URL` in the shell to the database's origin connection string and run `npm run db:migrate:worker` to apply it. Do not store this URL in `.env` before a Vinext build, because the build copies `.env` values to `dist/server/.dev.vars`. This migration creates an empty schema and does not copy the existing SQLite records. Back up SQLite and perform the data conversion/import separately before switching traffic. For production changes, review new PostgreSQL migrations against staging before applying them. Copy the Hyperdrive configuration ID from your account into `wrangler.jsonc` under `hyperdrive` as a binding named `HYPERDRIVE`; never commit a guessed or placeholder ID. For local `wrangler dev`, add account-issued connection details through the local Hyperdrive configuration or secret mechanism documented by Cloudflare. Do not put credentials in source control.

After binding setup, run `npm run build:vinext`, then `npx wrangler dev --config dist/server/wrangler.json` and exercise reads, writes, and callback transactions against the provisioned database. A bundle build does not verify Hyperdrive connectivity, PostgreSQL schema parity, connection cleanup under live traffic, or transaction behavior. Those remain unverified until tested against a live account-specific Hyperdrive database.
