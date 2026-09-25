# LLeeX 柳林电子交易所

面向西南财经大学学生的**数字资料 + 校园实物**交换社区。LLeeX 不是网盘资料站，也不是传统论坛，
而是一个由 **校园信息流 + 市集 + 代课行情盘 + 账户体系** 组成的信息市场。

- 品牌简称：**LLeeX**（正式简称，请勿写作 LEE / LLex）
- 中文全称：柳林电子交易所
- 标识：`src/components/brand.tsx` 内联的几何标记 + 字标；favicon 为 `src/app/icon.svg`
- 主题：浅色 / 深色双主题，首页 Hero 等自绘区块同样跟随主题
- 当前阶段：MVP。核心闭环已跑通：**搜索 → 找到资料/商品 → 交易/下载 → 发布 → 评论反馈**

## 技术栈

- Next.js 16（App Router / Server Actions / Route Handlers）
- React 19 + TypeScript
- Tailwind CSS v4 + @appica/ui-react
- Prisma 7 + SQLite（项目内 node:sqlite driver adapter，无需原生扩展）
- Zod
- Bun（本地单元测试）

## 本地启动

```bash
npm install

# 1. 准备环境变量
cp .env.example .env

# 2. 生成 Prisma Client
npm run db:generate

# 3. 初始化 SQLite
npm run db:init

# 4. 写入开发种子数据
npm run db:seed

# 5. 启动开发服务器
npm run dev

# 受限沙箱无法执行 next dev 时，可改用生产模式：
npm run build
npm run start
```

打开 <http://localhost:3000>。第 3、4 步可以合并成 `npm run db:reset`。

> 需要 Node `>= 22.5.0`。项目使用 Node 内置 `node:sqlite` 访问数据库，不再依赖 `better-sqlite3` 原生模块编译。
> 如果你本机的 Prisma engine 正常，也可以用 `npm run db:push` 代替 `npm run db:init`。

### 种子账号

种子脚本会创建 8 个演示账号，密码统一为 `lee123456`：

```text
linyuan / luoqi / chenxi / yangfan / xiaoyu / jiangnan / muyu / demo
```

`linyuan` 是管理员（可进入 `/admin`）。`demo` 账号只建议在本地开发环境使用；
生产环境通过 `ENABLE_DEMO_LOGIN=false` 关闭登录页的「快速体验」入口。

### 生产式调试预览（独立种子数据）

```bash
npm run build:debug
npm run start:debug -- --port 3001
```

`build:debug` 会重置并填充独立的 `prisma/debug.db`，将上传文件写入 `storage-debug`，并把生产构建输出到 `.next-debug`。普通的 `prisma/dev.db`、`storage/` 和 `.next` 不会被覆盖。`start:debug` 复用已填充的调试库；每次重新构建只重置调试库。调试模式使用本地专用凭据和 `https://preview.invalid` 作为 metadata origin；不要部署此调试构建。需要其他 HTTPS metadata origin 时设置 `DEBUG_SITE_URL`。
`start:debug` 默认只监听 `127.0.0.1`；种子账号使用公开的演示密码，切勿将此模式暴露到公网。

## 常用脚本

| 命令 | 说明 |
| --- | --- |
| `npm run dev` | 启动开发服务器 |
| `npm run build` | 生产构建（受限沙箱自动使用 worker threads 完成 page data 收集） |
| `npm run build:debug` / `start:debug` | 独立数据源的生产式调试预览，见上一节 |
| `npm run typecheck` | 生成路由类型后执行 `tsc --noEmit` |
| `npm run lint` | ESLint |
| `npm test` | Bun 单元测试（`bun test`） |
| `npm run verify` | `typecheck` + `lint` + `test` |
| `npm run db:generate` | 仅生成 Prisma Client |
| `npm run db:push` | 同步 SQLite schema、生成 Prisma Client 并迁移待处理举报唯一键 |
| `npm run db:init` | 使用 `prisma/schema.sql` 初始化本地库并迁移待处理举报唯一键 |
| `npm run db:seed` | 写入种子数据 |
| `npm run db:reset` | `db:init` + `db:seed`，恢复演示数据 |
| `npm run db:studio` | 打开 Prisma Studio |
| `npm run e2e` | HTTP 层验收（需要先 build + start） |
| `npm run e2e:orders` | 订单流程验收（下单 → 确认 → 完成 → 评价 → 取消） |
| `npm run e2e:security` | 授权、下载与会话验收（默认端口 3211） |
| `npm run e2e:reports` | 并发举报、审核状态与旧数据迁移验收 |
| `npm run dev:vinext` / `build:vinext` / `start:vinext` / `deploy:vinext` | Cloudflare Workers 路径，见下文 |

### 端到端验收

**HTTP 层**：`scripts/e2e-http.mts` 会对运行中的生产实例做一轮真实 HTTP 验收：首页与登录后的市集筛选、
实物挂牌独立 URL 与 canonical、登录态订单页、越权访问、搜索、sitemap 与挂售页。

```bash
npm run db:reset
npm run build
npm run start -- -p 3210        # 另开一个终端

# 再回到项目目录执行验收
E2E_BASE_URL=http://127.0.0.1:3210 npm run e2e
```

**服务层**：`scripts/e2e-orders.mts` 直接驱动 `src/server/orders.ts`，覆盖订单全流程与库存增减。
它会真实写入本地库，跑完记得 `npm run db:reset` 恢复演示数据。

```bash
npm run e2e:orders
```

**举报层**：`scripts/e2e-reports.mts` 验收重复 OPEN 去重、并发审核、挂牌终态以及旧数据迁移；它会在当前本地库插入并清理合成记录。

> 验收脚本复用 `src/lib` 与 `src/server` 源码，通过 `scripts/register-ts.mjs` 注册解析钩子，
> 因此只能用 **Node** 运行；Bun 目前不支持 `node:sqlite`，无法加载项目的数据层。

## Staging deployment

The current deployment model is one application instance using SQLite and local upload files. Keep both on durable storage. Multi-instance or network-mounted SQLite deployment has not been verified; do not scale horizontally without replacing the database/storage adapters.

Use Node.js 22.5 or newer. Generate a random `AUTH_SECRET` once with `node -e 'process.stdout.write(require("node:crypto").randomBytes(32).toString("hex"))'`, then store it in the deployment secret store. Production rejects the example secret and secrets shorter than 32 characters; do not regenerate it per release or existing sessions will be invalidated. Provision the actual HTTPS origin in `SITE_URL` and persistent Node storage paths before applying schema:

```bash
: "${AUTH_SECRET:?set the persistent secret from the deployment secret store}"
export DATABASE_URL="file:/srv/lee/data/lee.db"
export STORAGE_DIR="/srv/lee/storage"
export SITE_URL="https://<provisioned-staging-host>"

npm ci
npm run db:push
npm run build
npm run start
```

`db:push` also generates Prisma Client and applies the idempotent open-report-key migration. It keeps the oldest existing open report per reporter/target and marks later duplicates rejected. Do not run `db:reset` or `db:seed` against staging; both are for local fixtures. Provision the staging hostname and persistent volume outside this repository before deployment.

Production also requires an HTTPS, non-localhost `SITE_URL`; the app throws at import time otherwise, so a misconfigured deploy fails fast instead of emitting wrong canonical URLs.

## Cloudflare Workers (vinext)

Cloudflare currently recommends [vinext](https://developers.cloudflare.com/workers/framework-guides/web-apps/nextjs/) for Next.js on Workers. vinext is beta. The existing `npm run dev`, `npm run build`, and `npm run start` scripts remain unchanged for the Node path; the separate Worker path is:

```bash
npx vinext check
npm run build:vinext
npx wrangler deploy --dry-run --config dist/server/wrangler.json
```

The dry run validates the generated Worker bundle and assets; it does not deploy. Do not deploy this project yet. Set the real HTTPS `SITE_URL` as a Worker variable and `AUTH_SECRET` as a Worker secret (`npx wrangler secret put AUTH_SECRET`) before a future deployment. This app uses its own username/password login and has no external OAuth callback URL; `SITE_URL` supplies canonical, robots, and sitemap origins, and session cookies are `Secure` in production.
The generated deploy command is `npm run deploy:vinext`; it has not been run and must remain unused until the database/storage migration and external bindings are complete.

The current Worker config only binds static assets (`ASSETS`). The app database still uses Prisma with a custom `node:sqlite` adapter, which is a non-functional stub in Workers even with `nodejs_compat`. Uploads still use `node:fs`; Workers' `/tmp` filesystem is temporary per request. A persistent Worker-compatible database adapter and object-storage adapter (for example, D1 and R2 bindings) plus migration and end-to-end validation are required before deployment. Local `DATABASE_URL=file:...` and `STORAGE_DIR` do not provide persistent Worker storage.

The current build and dry-run commands are safe to use before those bindings exist. A successful bundle does not mean application routes that query the database or access uploaded files can run.

## 信息架构：信息流 + 两个市场

**首页 `/` 是公开 Feed**：牌面 Hero（经纬坐标与行情锚点）+ 校园动态流，未登录也能浏览。

**市集**是主市场：资料 / 实物 / 求资料 / 经验**不是四个板块，而是同一条信息流上的一个筛选维度**；
课程、分类、标签同样只是挂牌的属性。

**代课**是完全独立的第二个市场（`/substitute`），按交易日 + 连续节次组织，有自己的双向行情盘，
**不进市集信息流**，市集的计数与 sitemap 也一律排除它。

项目处于 **in dev** 阶段，不做兼容层：页面被替换时直接删除，只在确有外部书签价值的旧规则页
保留 301 重定向（见下表）。

| 入口 | 说明 |
| --- | --- |
| `/` | 公开首页：品牌 Hero + 校园动态流 + 搜索入口 + 登录/注册 |
| `/market` | 市集：搜索 + 类型筛选 + 排序 + 分类/标签 + 分页 |
| `/market?kind=RESOURCE` | 只看资料（GOODS / WANTED / EXPERIENCE 同理） |
| `/post/[slug]` | **唯一的详情路由**：所有类型共用，`Product` / `LearningResource` JSON-LD 按类型切换 |
| `/substitute` | 代课市场：时段行情盘（求代课 / 接代课 两侧报价）+ 下单面板 |
| `/substitute?date=YYYY-MM-DD` | 切换到未来 7 个交易日中的某一天 |
| `/u/[username]` | 个人主页：挂牌 / 收藏 / 下载 / 点赞；本人可见「编辑资料」与「交易凭证」 |
| `/publish` | 发布挂牌 |
| `/orders`、`/orders/new`、`/orders/[id]` | 订单列表、确认下单、订单详情 |
| `/login`、`/register` | 账号登录与注册 |
| `/settings/security` | 账户安全：修改密码 + 登录设备管理（`noindex`） |
| `/eura` | **LLeeX EURA** 终端用户规则协议 |
| `/help/email` | 西财学生邮箱认证说明 |
| `/admin`、`/admin/reports` | 管理台与举报处理（仅工作人员） |
| `/files/[assetId]` | 资料下载（校验订单与授权） |
| `/go/[postId]`、`/api/posts/[id]/view` | 外链跳转与浏览量统计 |

资源接口：`/robots.txt`、`/sitemap.xml`、`/icon.svg`。

**301 重定向**（`next.config.ts`）：`/about`、`/guidelines`、`/privacy` → `/eura`。
这三张旧规则页已删除，协议内容统一收敛进 `/eura`。

已删除且**无重定向**的路由：`/resources`、`/goods`、`/wanted`、`/experience`、`/search`
（均返回 404），以及课程库 `/courses`（课程仍是挂牌属性，但不再是一级入口）。
搜索和筛选都收敛进 `/market` 的查询参数。

## 已实现的核心页面

- `/` **首页 Feed**：跟随主题的牌面 Hero（经纬坐标、LLeeX 指数、热门标的）、分类 Tab、双列卡片流、情感化空状态
- `/publish` **挂售**：一个页面选类型（资料 / 实物 / 求资料 / 经验），表单只显示该类型需要的字段
- `/market` 市集信息流：类型筛选、排序、分类 / 标签侧栏、分页
- `/post/[slug]` 详情：正文、文件或外链、下单入口、点赞、收藏、评论、举报
- `/substitute` **代课市场**：行情盘、双向报价、我的挂单、发布与撤单
- `/u/[username]` 个人主页：本人可编辑资料、导出交易凭证；访客只看公开板块
- `/orders` / `/orders/[id]`：我买到的 / 我卖出的、状态时间线、站内留言、评价
- `/settings/security` 账户安全：修改密码、查看并注销登录设备
- `/login` / `/register` 账号登录与注册
- `/admin/reports` 管理员举报处理：隐藏、删除、封禁作者

### UI 全部基于 Appica UI

界面不再手写等效组件，统一使用 `@appica/ui-react`：

| 场景 | 组件 |
| --- | --- |
| 表单与校验 | `Form`（服务端字段错误回填）+ `Field` / `FieldLabel` / `FieldError` |
| 下拉选择 | `Select` / `SelectTrigger` / `SelectContent` / `SelectItem` |
| 卡片与容器 | `Card` / `CardHeader` / `CardTitle` / `CardDescription` |
| 类型筛选 | `ToggleGroup` + `Toggle`（组合 `Button`） |
| 状态与标签 | `Badge`（可 `render` 成链接，用于标签/分类筛选） |
| 导航 | `Navigation` / `NavigationList` / `NavigationLink` |
| 分页 | `Pagination` / `PaginationList` / `PaginationLink` / `PaginationEllipsis` |
| 行情表 | `Table` / `TableHeader` / `TableRow` / `TableCell` |
| 弹窗 | `Dialog` / `DialogContent` / `DialogTitle`（编辑资料、举报、交易凭证） |

## 账户与安全

- **注册 / 登录**：用户名 + 密码，`bcryptjs` 哈希；Cookie 中只放不透明随机令牌，库里只存加盐哈希。
- **修改密码**：校验当前密码 → 写入新哈希 → **立即注销其余设备**，旧令牌不再可用。新密码至少 10 位。
- **登录设备**：列出当前账号的有效会话（登录时间、到期时间、UA），可单独退出某台设备或一键退出其他设备。
- **编辑资料**：昵称 1–32 字，简介 ≤200 字，学院 / 专业 / 年级各带长度上限，仅本人可改。
- 生产环境强制 `AUTH_SECRET` ≥32 字符且非示例值；会话 Cookie 带 `Secure`。

## 校园实物与订单

- 实物挂牌：成色、地点、交易方式、库存、运费
- `/orders/new?postId=...` 确认订单：数量、自提 / 快递、联系方式、收货地址

**订单只做「登记与流转」，不做支付**：资金结算由交易双方线下自行完成，平台不经手任何款项。

```text
PENDING（待卖家确认）→ ACCEPTED（交易中）→ COMPLETED（已完成）
        ↘ CANCELLED（买家取消 / 卖家拒绝，实物库存与代课名额回补）
```

- 下单即占用实物库存；取消、拒绝都会把库存加回去。
- 卖家确认后，买家才能下载付费资料（`/files/[assetId]` 会校验）；免费资料任何人可下载。
- 订单完成后买家可以评价一次，评分累计到卖家的 `reputation`。
- 站内留言按订单隔离，非交易双方不可见。

## 代课市场（独立市场）

代课 **不是市集里的一个类型**，而是与市集平行的第二个市场。它在 `Post` 上使用
`kind = "SUBSTITUTE"`，并额外带四个字段：

```text
subSide    SEEK 求代课（我出报酬找人替我上） | TAKE 接代课（我去上，收报酬）
subSlotId  时段 id，如 morning-1-2 / afternoon-2-4 / evening-1-3
subDate    上课日期 YYYY-MM-DD
subPeriods 连续节数 2 | 3
```

口径参照期权行情盘：

| 行情盘概念 | LLeeX 代课 |
| --- | --- |
| 行权价那一行 | 时段（连续 2–3 节） |
| Calls / Puts 两侧 | 左侧「求代课」/ 右侧「接代课」 |
| 买价 / 卖价 | 求方出价 / 接方要价 |
| 成交量、持仓量 | 已成交笔数、在场挂单与剩余名额 |
| 价差 | 求代课最优出价 − 接代课最优要价，`≥ 0` 即标记「可成交」 |

每天 12 节课：上午 4、下午 5、晚上 3。连续 2–3 节且**不跨越半天边界**，
因此一共能组合出 15 个时段（上午 5、下午 7、晚上 3）。撮合完成后的委派记录落在
`SubstituteOrder` 表，顶栏「待处理事项」用它计数。

- 发布与撤单走 `/substitute` 页面的下单面板，`createSubstituteQuote` 与市集共用同一套挂牌编号序列。
- 代课报价同样挂在 `/post/[slug]` 详情上，因此点赞、评论、举报、订单流程全部复用。
- 代课报价的 `stock` 是剩余名额，与实物库存共用「下单占用 / 取消回补」机制。
- 代课挂牌**不会**出现在 `/market` 信息流、市集统计与 sitemap 中。

## 数据模型

关键模型位于 `prisma/schema.prisma`：

```text
User, Session, Course, Category, Tag, PostTag,
Post, Asset, Comment, Like, Favorite, Download, Report, MarketStat,
Order, OrderMessage, Review, SubstituteOrder
```

设计要点：

1. `Post` 是唯一内容单位：资料 / 求资料 / 经验帖 / 实物 / 代课 = 一个帖子 = 一个独立 URL。
2. 计数冗余在 `Post` 上，互动行为在事务中原子自增，便于列表排序。
3. 课程（Course）仍是挂牌的属性与 SEO 长尾来源，但不再是一级入口。
4. 金额统一以「分」存储。**MVP 不做支付**：订单只记录双方意图与进度，不产生任何资金流水。
5. 订单保存下单时的标题与价格快照，帖子被修改或下架也不影响历史订单。
6. 代课用 `kind = "SUBSTITUTE"` + `subSide` / `subSlotId` / `subDate` / `subPeriods` 表达，
   市集侧的查询一律带 `kind != "SUBSTITUTE"`，两个市场在数据层就分开了。
7. `Post.direction` 标记挂牌方向（`SELL` 出让 / `BUY`·`WANT` 求购 / `OFFER` 提供服务），
   列表与卡片据此切换文案。
8. `SubstituteOrder` 保留撮合后的委派记录（双方、时段、报酬、状态），与市集订单分离。

## 版权与内容安全

LLeeX 鼓励原创、授权、开源与公共领域内容。发布时必须选择授权声明；
资料页提供举报入口，管理员处理流程与删除 / 隐藏能力已在数据模型中预留。
终端用户规则协议见 `/eura`，发布与交易前请确认已阅读。

## 当前不做的事情

- 支付通道、资金担保与退款流程（订单只做登记，结算走线下）
- 复杂推荐算法与原生 App
- AI 聊天
- 会员体系与几十种等级
- 虚假行情：代课行情盘上的每个数字都来自真实挂单，不生成模拟 K 线或撮合动画

先把「挂售 → 浏览 → 订单」这条主线做扎实，再谈增长与商业化。
