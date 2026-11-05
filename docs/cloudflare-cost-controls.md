# Cloudflare 费用滥用审查与防护

审查日期：2026-10-24（Asia/Shanghai）。目标为 Vinext Worker + D1，资料暂时仅支持外链，站内文件上传/下载关闭。本文记录代码证据、运行边界和上线要求，不代表已修改 Cloudflare 账户或完成生产验收。

## 审查确认的放大路径

| 路径 | 原有行为与计费放大 |
| --- | --- |
| Worker 入口 | 无应用前限流和显式 CPU 上限；请求可进入 SSR、D1、bcrypt 和邮件路径。 |
| 注册 | 每次合法注册尝试都触发带多表关联的全局过期账户清理。 |
| 邮件 | 注册、修改提示邮箱、订单留言等均能发信，无全站累计上限。 |
| 浏览统计 | 匿名标识包括可随意更换的 User-Agent；一次请求最多 25 条 PostView 写入和 25 次 Post 更新。冷 isolate 的第一次请求会删除过期浏览记录；现在每次最多 100 条、每个进程每天最多清理一次。 |
| 外链跳转 | 更换 User-Agent 可绕过六小时下载去重；无有效下载目标也可能先写记录；HEAD 默认复用 GET 时可能触发统计。 |
| 通知确认 | 重放相同 ID 会重写 pushedAt；先完整解析 JSON/遍历任意长度数组，再截取 20 个 ID。 |
| 首页代课 | 无界读取当天全部报价、正文和作者，分组后仅展示少量卡片。 |
| 搜索/分页 | 大量 contains/关联条件用于 count 和列表两遍筛选；无界 OFFSET；部分排序缺少对应索引。 |
| 评论、用户统计、页头 | 一次页面渲染加载全部评论、用户帖子或历史订单，再在 JS 中统计。 |

以上是源码可确定的逻辑工作量，不是线上 D1 账单实测。`LIMIT` 只限制返回量，并不能证明扫描行数有界；索引维护也会计入 D1 写入成本。

## 防护分层

本轮已实现并通过本地验证（2026-10-24：typecheck / lint / 81 项单测 / 四个隔离 SQL 验收脚本 / Worker 构建 / 对 `dist/server/wrangler.json` 的 wrangler dry-run）。实际参数：

- Worker 入口 `src/worker/`：`cpu_ms=1000`、`subrequests=50`；URL ≤ 8 KiB；非 GET/HEAD 请求体 ≤ 128 KiB（按实际字节流式计数，不信任 Content-Length）；原生限流读 IP 120/60s、global 1200/60s，写 IP 12/60s、global 120/60s（namespace 7628101–7628104，仅绑定 `cf-connecting-ip`）；静态资源 `run_worker_first: false`，由平台 ASSETS 直接供给不进计费 Worker。
- D1 全球每日预算（迁移 0002，表 `DailyBudget` 固定三行，UTC 跨日）：`dynamic` 10,000、`mutation` 1,000，可在 `DAILY_DYNAMIC_REQUEST_LIMIT` / `DAILY_MUTATION_LIMIT` 覆盖，空值/非法值/0 直接 503 fail-closed；`/go/*` 的 GET 计入 mutation。
- 每日邮件预算（迁移 0002 + 0003）：全站 `email` 100 次/天，`DAILY_EMAIL_LIMIT` 可调；耗尽只保存站内通知、跳过发信；提示邮箱确认信另有账户级 60 秒冷却。
- `BILLING_GUARD_PAUSED` 置非 `"false"` 值时入口在任何绑定、限流、D1、应用之前统一 503，可一键止血。

1. 在进入 Vinext 前做原生限流、请求体字节上界和暂停开关。拒绝请求不应触发业务查询、密码计算或发信。
2. 使用 D1 条件 SQL 原子预留固定行的 UTC 每日额度，所有机房共用。拟定初始值：动态请求 10,000 次、变更请求 1,000 次、邮件发送尝试 100 次。
3. 修正统计身份、幂等更新、清理批次、列表查询上界和实际使用的索引。
4. 保持用户内容、通知、受保护外链和包含个人状态的 HTML/RSC 为私有内容，不用公共整页缓存掩盖成本问题。

## Worker 入口的已实现约束

- 静态资源由平台 ASSETS 优先匹配：`assets.run_worker_first: false`，保留 `not_found_handling: "none"`。命中的静态资源不进入 Worker，也不消耗原生限流及 D1 每日预算；未命中才进入动态入口，不能用文件扩展名跳过预算。
- 入口依次检查暂停开关、URL、可信 IP，调用 IP 原生限流、global 原生限流，然后检查 Content-Encoding、Content-Length 和实际 body 字节，最后预留 D1 每日预算，再调用 Vinext。暂停、原生拒绝、体积超限时 D1 零调用；被 IP 拒绝的请求不再消耗共享 global 额度。
- 请求体上限为 **128 KiB（131,072 bytes）**。Content-Length 超限可提前拒绝，较小或缺失时仍读取实际字节；BYOB 流最多读取到 131,073 bytes 后取消。只接受未设置或 `identity` 的 Content-Encoding，其他编码返回 415，避免压缩包进入框架解压路径。413 文案同步为“请求体超过 128 KiB”。测试固定序列化的 65,861 bytes 中文长表单可完整解析，并验证多字节 131,072 bytes 放行、实际 131,073 bytes 拒绝。multipart 大小还取决于 boundary、字段头和 URL 内容，该回归样本的字节数不是所有合法序列化的绝对最大值。
- 入口直接用 `env.DB` binding 调用 `reserveD1DailyBudget`，预算模块不引入 Prisma。所有进入入口并通过前置检查的动态请求（含 404、HEAD、OPTIONS）均预留 `dynamic`；所有非 GET/HEAD，以及 GET `/go/*`，再预留 `mutation`；`/api/posts/views` 与 `/api/notices` 是随浏览触发的 beacon，按读请求计限流并只预留 `dynamic`，否则写额度会被浏览量先吃光。GET 跳转会写下载统计；HEAD 不计 mutation。
- 跳转分类使用 URL pathname 解码、分隔符及点段归一化，覆盖编码的 `go`、重复斜杠和点段；编码分隔符保守计入写预算。query 不影响分类，不改写传给 Vinext 的 URL。
- `DAILY_DYNAMIC_REQUEST_LIMIT` 和 `DAILY_MUTATION_LIMIT` 为可选 string，只有未配置才分别默认 **10000** 和 **1000**；任一配置为空、非法、非正安全整数（包括 0）时整个动态入口返回 503，应用和 D1 零调用。UTC 日期由同一次请求的时间生成，条件 UPSERT 在跨 UTC 日时原地重置固定预算行。
- DB 缺失、查询异常、任一每日额度用尽均返回 **503 + Cache-Control: no-store**，不记录拒绝日志。先预留 dynamic，再预留 mutation；后者拒绝时 dynamic 已用额度不退款。预留不是业务成功计数，失败请求也可能占用额度；每日耗尽后的拒绝查询本身仍消耗 D1。
- 原生限流 namespace **7628101–7628104** 分别预留给本项目的 READ_IP、READ_GLOBAL、WRITE_IP、WRITE_GLOBAL，配置测试断言四个值。namespace 在账户内共享，**不可跨项目复用**；克隆项目或为独立环境隔离计数时必须分配新值，否则会共用额度。

本轮核查发现已有 `dist/server/wrangler.json` 仍含 `run_worker_first: true` 和旧 namespace 1001–1004，是修改前的产物；该产物尚未包含本轮入口修正，不能用于发布。安装版 Wrangler schema 明确 true 会将所有请求送入 User Worker；本轮按平台静态资源优先语义改为 false。现有 Vite 配置未启用 Vinext 的静态 HTML CDN 缓存模式，源码将显式保留 false 和 `none`。本轮不手改生成产物、不跑全量 build/dry-run，主线程在全部业务代码完成后统一重建并检查生成配置与入口。

## 不能承诺的费用边界

- [Workers 原生限流](https://developers.cloudflare.com/workers/runtime-apis/bindings/rate-limit/)按机房近似计数，不能单独提供全球每日/月度硬上限。
- D1 每日预留能限制被应用接纳的工作和发信次数；预留查询本身仍消耗 D1，用尽后也需要低成本查询来确认状态。
- 请求已经进入 Worker 后，即使立即返回 429/503，Worker 请求费和少量 CPU 仍可能计费。每日业务额度、单请求 CPU 限制都不是 Cloudflare 账户的总账单封顶。
- 单条 D1 查询的 rows_read 取决于真实数据和执行计划；配置最多 N 个请求不等于最多 N 行查询。
- [单请求 CPU 限额](https://developers.cloudflare.com/workers/platform/limits/)约束每次执行，不限制攻击者发送的请求总数。

## 上线前账户侧措施

需要在实际 Cloudflare 账户完成并验证：

- 在自定义域名的 WAF/Rate Limiting 规则中尽量在 Worker 执行前拦截恶意流量；检查 workers.dev、预览 URL 是否绕过该域名的规则，生产按路由情况关闭旁路。
- 检查实际订阅与 Workers/D1/邮件计费、用量告警和可用支出控制；告警不是硬停止开关。
- 在隔离 Worker/D1 上应用新增迁移，观察正常业务与重复请求的 `rows_read`、`rows_written` 和 CPU；不要在生产库 reset/seed。
- 验证绑定/配额配置缺失时拒绝业务，以及暂停开关能在框架和付费服务前返回拒绝。
- 依据真实流量调整保守额度。校园网络常共用出口 IP，IP 限流存在误伤，需要结合身份验证和账户侧规则调优。

本轮不部署，不运行远端 SQL，不改账户计费方案。
