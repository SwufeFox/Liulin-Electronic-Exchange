# Cloudflare Workers 部署状态

## 当前状态：LLeeX 应用不能完整部署到 Workers

仓库提供了 vinext/Workers 的构建配置，但它目前只证明应用包可以构建，不能提供可运行的生产应用。不要对当前项目运行 `npm run deploy:vinext`，也不要将成功的 dry run 当作部署验证。

应用请求路径仍依赖以下 Node 运行能力：

- Prisma 7 的 `NodeSqliteAdapterFactory` 使用 `node:sqlite` 和本地 SQLite 文件。Workers 没有可持久化的本地数据库文件。`nodejs_compat` 不会把文件 SQLite 转成 D1。
- 上传与下载通过 `node:fs` 读写本机目录。Workers 实例不共享持久目录，当前 Asset 路由没有 R2 适配。
- 邮件通过 Nodemailer SMTP socket 发送。Workers 不提供通用 TCP SMTP socket；当前注册验证与事件邮件不能在 Worker 上送达。
- `src/lib/env.ts` 直接导入 `node:path`，会在 Worker 路径上触发 Node 专属代码；会话与邮箱 token 也依赖 `node:crypto` API。

因此，当前没有一条诚实可写成“将这个应用部署到 Workers 即可运行”的步骤。只替换 D1 连接并不足够：Prisma schema/provider/驱动、事务语义、文件接口、邮件发件通道、crypto/path 模块和所有依赖这些能力的请求都需要一起适配。D1 + R2 + Workers 可调用的邮件服务 API 是可能的目标架构，但仓库尚未实现这些适配器，也没有迁移或端到端验证。

## 目前可执行的构建诊断

在已安装依赖的仓库根目录执行：

```sh
npx vinext check
npm run build:vinext
npx wrangler deploy --dry-run --config dist/server/wrangler.json
```

这三步仅检查兼容性提示、生成 Worker bundle 和检查 Wrangler bundle 配置；不会验证 D1 查询、用户认证、上传下载或邮件。dry run 若通过，也不代表这些功能可工作。当前 Worker 配置只有静态资产 binding `ASSETS`，没有 D1/R2/邮件服务 binding。

## 变成可部署应用前的工作

需要单独完成并验证以下切片，全部通过后再发布真实部署教程：

1. 选定 Workers 兼容的数据访问方式，将当前 SQLite Prisma adapter 替换为 D1 实现，并提供完整 schema/migration；验证依赖事务的订单、计数和报告流程。
2. 抽象文件存储接口，将上传、授权下载、删除全部切到 R2，并设置 bucket binding 与文件大小限制。
3. 将 Node SMTP 替换为 Workers 可用的邮件 API（例如经 HTTPS 调用的事务邮件供应商），在不泄露密钥的情况下覆盖注册验证和提示邮件。
4. 替换 Node 专属路径/加密导入，确认 Workers 运行时和构建产物不再加载 `node:sqlite`、本地 fs 或 SMTP socket。
5. 在 Cloudflare 本地模拟环境及部署后的 Worker 上验证注册→收信→验证→登录、数据库读写、文件上传/下载和关键交易流程，再记录部署命令、bindings、secrets 与迁移步骤。

在上述条件完成前，受支持的生产部署方式见仓库根目录 `AGENTS.md` 的 Node 部署章节；邮箱接入见 [邮箱验证与邮件提示](./email-service.md)。
