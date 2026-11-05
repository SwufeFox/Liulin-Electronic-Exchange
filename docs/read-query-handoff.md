# 读取查询修复交接

本次只修改查询代码、相关页面提示和定向测试；schema/index 迁移、生产构建、全量验证由主线程处理。没有生成 Prisma 客户端或重置开发数据库。

## 搜索边界与语义

`src/server/posts.ts` 的搜索路径先用 SQLite `WITH candidates AS MATERIALIZED` 收集最新 1000 条已发布的市集挂牌（按 `createdAt DESC, id DESC`，排除 SUBSTITUTE），再做原 contains 对应的 LIKE 匹配。候选边界先于关键词和细分筛选：在此范围内保留标题、摘要、正文、标签名、课程名、课程代码大小写变体、作者用户名/展示名的匹配。计数是候选范围内的全部匹配数；分页只再读取至多 48 张卡片。非搜索浏览继续使用全量 count，不截断市集统计。

`/market` 明示“仅搜索最新 1000 条已发布市集挂牌，结果数量仅对应该范围”。这是一项可见的产品取舍：旧内容不在当前搜索范围内。中文短词和标签/课程语义不适合直接改成普通分词 FTS；此次没有把 contains 换成不等价的词项检索。

**LIKE 没有走索引。** 定向测试捕获实际 Prisma SQL 并执行 EXPLAIN：

```text
MATERIALIZE candidates
SEARCH Post USING INDEX Post_status_kind_likeCount_idx (status=?)
USE TEMP B-TREE FOR ORDER BY
SCAN p
... User/Course/PostTag/Tag 按键查找 ...
USE TEMP B-TREE FOR ORDER BY
```

真实 SQL 的原生 LIKE 调用计数，在 1030 条匹配挂牌上从 9270 降至 9000。该数值验证的是子串匹配量下降，并不代表整体耗时同比下降。候选收集目前仍需按 status 扫描并排序，因此本次只给子串匹配工作量和结果物化数量设界，不能声称整个请求已与总量无关。

主线程应合并并验证适合候选收集的索引，例如 `Post(status, createdAt, id)`，并检查实际 EXPLAIN 是否消除候选收集的临时排序。把 `kind` 放在 `createdAt` 前面不能直接满足 `kind <> SUBSTITUTE` 跨种类的全局时间排序。若需要恢复全站检索，应另行合并索引迁移、中文子串/短词策略、标签/课程/作者关联内容的同步与回填，并验证旧记录搜索结果；不能仅添加普通索引后认定 `%q%` 已加速。

## 代课 book/index 与卡片

`getSubstituteBook` 的笔数、剩余名额、成交笔数和最优价来自所有有效时段报价的 groupBy；每时段最近一条成交报价的价格由一次窗口函数查询取回（`ROW_NUMBER() OVER (PARTITION BY subSlotId …)`），不再按 15 个时段各发一条查询。`getSubstituteIndex` 对当日及前一日的全部有效报价进行数据库加权聚合，保留成交优先、无成交退回挂单均价及 sample 含义。

报价卡片独立限制为当日最新 100 条。页面明确说明筛选只作用于这批最新卡片，行情和指数统计全部报价；空态也明确是最新报价范围内没有匹配。卡片有上限不影响最优价、库存、成交统计或指数 sample。行情的“最近成交价”沿用原先含义：最近一条 salesCount > 0 的报价的标价，并非独立成交事件的成交价。

主线程可评估 `(kind, status, subDate, createdAt, id)` 对最新卡片，以及包含 subSlotId 的索引对行情/最近成交的作用。这里没有修改 schema。

## Header 与首页聚合

`getHeaderAttention` 改成数据库计数，不向页面拉取历史订单/留言数组。`order-attention.ts` 保持原样：卖家待确认、进行中双方可完成、买家待评价，以及对方最后发言等待回复。已匹配委派仍计入 substitutes，代课订单仍同时进入 orders 和 substitutes；工作人员待处理举报照常计数。没有设置计数上限。

市场热度指数改为全量逐帖取整后求和的 SQL 聚合，保留 heatScore 公式和毫秒边界，避免把有限卡片的热度当全站指数；均价排除独立代课市场。下载趋势用一条 `GROUP BY strftime('%Y-%m-%d', createdAt, '+8 hours')` 按 UTC+8 自然日计数（`Download` 没有 `createdAt` 索引，避免每天一条 count 反复全表扫描），热门课程按 courseId/kind 聚合，不再拉取全部帖子明细。

## 已完成定向验证

```powershell
node --experimental-strip-types --import ./scripts/register-ts.mjs scripts/check-read-queries.mts
bun test src/lib/market.test.ts src/lib/substitute.test.ts src/lib/format.test.ts
npx eslint src/server/posts.ts src/server/market.ts src/server/attention.ts src/server/substitute.ts src/app/market/page.tsx src/app/substitute/page.tsx scripts/check-read-queries.mts
```

隔离 SQLite 测试验证：1000 条搜索候选物化与真实 SQL 计划/LIKE 调用量、中文/标签/课程/作者/通配符与旧 contains 的对照、分页、125 条报价超过 100 卡片后的完整统计、旧报价最优价与成交价、加权指数及无成交/空日、144 组订单业务对照及 matched 委派/举报权限、1030 条市集全量热度/总数/均价/课程聚合、Math.round 半分边界前后 1ms、UTC+8 下载日期边界。临时数据库自动清理。相关 Bun 测试为 24 pass / 62 assertions，定向 ESLint 通过。
