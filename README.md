# LLeeX 柳林电子交易所

> **流通学业智慧与校园资产。**
> 西南财经大学学生的课程资料、二手闲置与代课互助市场。

![首页](artifacts/llex-home.png)

深色主题：

![首页 · 深色](artifacts/llex-home-dark.png)

## 这是什么

大学四年里，有很多东西本该流转起来：学长手上的计量笔记、只用过一学期的教材、期末前一周大家都想找的真题，
还有那些"这节早八我实在去不了，谁能替我上"的时段。它们通常散落在几十个微信群里，发出去三分钟就被刷走。

LLeeX 想把这些放到一个**看得清、找得到、有记录**的地方。它借用了交易所的隐喻——但不是为了装金融范儿，
而是因为交易所恰好解决了同一类问题：**信息要有编号和坐标，价格要能比较，成交要有凭据。**

所以你能看到：挂牌有编号（`№ 00024`）、课程有代码（`计量经济学 · JLJ`）、首页有一条全校指数（`LLeeX 3000`），
代课有一个双向报价的行情盘。听起来唬人，用起来就是一个更整齐的跳蚤市场。

## 四个面

### 市集 · `/market`

主市场。资料 / 闲置 / 求购 / 经验**不是四个板块，而是同一条信息流上的筛选维度**——
你不需要先决定"我要去哪个频道"，直接搜、直接刷就行。课程、分类、标签也都只是挂牌的属性，不是入口。

市集内搜索会保留类型、分类、课程、标签和排序，重新搜索从第一页开始。发布表单按账号保存当前标签页的草稿，离开返回或刷新后可继续编辑，发布成功后自动清除；浏览器会话存储不可用时会提示刷新或关闭可能丢失。

浏览量仍按访客在 30 分钟内去重；浏览器先在当前标签页聚合浏览记录，页面隐藏或离开时批量上报，单次最多 25 条，因此统计可能稍晚入库。
站内页面导航默认关闭 Next 自动预取；链接仍在点击后正常导航，未点击的目标页不再因进入视口而触发预渲染，首次点击等待真实响应。

### 代课 · `/substitute`

独立于市集的第二个市场。它按**交易日 + 连续节次**组织，左边是「求代课」（我需要有人替我上），
右边是「接代课」（我可以去上），中间是价差。两侧报价一旦有交集，盘口就会亮起来提示可以撮合。

每天 12 节课（上午 4、下午 5、晚上 3）。连续 2–3 节且不跨越半天边界，一共 15 个时段。

报价只接受 0–1000 的整数元，允许 0 元。报价详情单独展示日期、连续节次、方向、名额、每节报酬与总报酬；行情筛选和手机挂单面板状态随链接保留。

![代课行情盘](artifacts/llex-substitute.png)

### 订单与账户

**平台不经手任何款项。** 订单只记录"谁和谁约好了什么、进行到哪一步"，
钱和货由双方线下自己结清。状态流转是：

```
待确认 → 交易中 → 已完成
      ↘ 已取消（实物库存与代课名额会自动回补）
```
进入“已完成”前，买家与卖家需分别确认交付和线下结算已完成；双方都确认后，订单才会完成。平台只记录确认状态，不核验付款或交付。

实物挂牌可按卖家设置选择校内自提、快递或两者；运费只计入选择快递的订单。订单金额是挂牌参考价和参考运费，不是平台应收款；双方可在订单留言中协商最终金额并线下结算，平台不单独保存协商价。

封面图是可选图片链接，实物挂牌建议使用实拍图展示整体、成色与瑕疵。页面上的信用等级代表站内记录，不等于学籍核验或交易担保。

卖家确认之后，买家才能下载付费资料。完成后可以评价一次，评分累计进卖家的信誉。

取消或拒绝待确认订单前需再次确认。订单详情列出挂牌参考单价、数量和运费；快递地址可稍后通过订单留言补充，填写并提交后交易双方即可查看。

账户方面：用户名 + 密码注册登录，可以改密码（改完其他设备自动下线）、查看并踢掉登录设备、
编辑个人主页资料。账户菜单里的「提示」可以打开浏览器通知，或填一个邮箱接收邮件——代课被接单、对方确认或留言时才会响。浏览器通知需要页面还开着且已授权；开启后最多每两分钟检查一次，关掉浏览器之后靠邮件。

![个人主页](artifacts/llex-profile.png)

### 首页

未登录也能看的公开 Feed：牌面 Hero + 校园动态流。Hero 上有经纬度坐标和一整条行情锚点，
纯装饰——但它是这个产品最像"交易所"的地方。

## 快速开始

```bash
npm install
cp .env.example .env
npm run db:reset     # 建库 + 灌演示数据
npm run dev          # http://localhost:3000
```

需要 **Node 24.22.1+（或 26.12.1+）**，版本以 `package.json` 的 `engines` 为准，`.nvmrc` 固定 24.22.1（数据层用的是 Node 内置的 `node:sqlite`，不需要编译原生模块）。

### 演示账号

密码统一 `lee123456`，其中 `linyuan` 是管理员（可以进 `/admin`）：

```text
linyuan / luoqi / chenxi / yangfan / xiaoyu / jiangnan / muyu / demo
```

## 数据库维护 CLI

`npm run db:admin` 用于本地账号和帖子维护，目标必须明确写成 `--target local` 并指定 `--db`。写操作默认 dry-run；本地实际写入还必须传 `--apply`、匹配的 `--confirm-db` 和输出中显示的精确 `--confirm-target`。管理员提权必须确认当前角色，且目标用户需要唯一匹配的邮箱和非空 `emailVerifiedAt`。

远端目标使用 `--target remote`，CLI 仅生成 SQL 文本，绝不会调用 Wrangler 或执行远端写入。生成的 SQL 需人工核对；管理员提权语句会限制邮箱、已验证状态和原角色，但执行前仍须先确认邮箱唯一。生产数据操作前，必须先在隔离副本完成数据迁移、验证 schema 与数据完整性并留存可恢复备份；本 CLI 不负责生产数据迁移。

示例：

```bash
npm run db:admin -- --target local --db prisma/dev.db users list
npm run db:admin -- --target local --db prisma/dev.db users promote-admin --account user@example.com --confirm-role USER
npm run db:admin -- --target remote users promote-admin --account user@example.com --confirm-role USER
```

## 技术栈

Next.js 16（App Router / Server Actions）· React 19 · TypeScript · Tailwind CSS v4 ·
[@appica/ui-react](https://www.npmjs.com/package/@appica/ui-react) · Prisma 7 + SQLite · Zod。

所有界面统一基于 Appica UI，不手写等效组件。浅色 / 深色双主题，自绘区块（比如首页 Hero）也跟随主题。

## 部署

目前 Node 部署路线是**单实例 + 本地 SQLite + 本地文件存储**，两者都要放在持久卷上。
多实例或网络挂载 SQLite 未经验证，换掉数据库/存储适配器之前不要横向扩容。

Cloudflare Workers 正在接入 D1：`wrangler.jsonc` 已声明 `DB` binding，Worker Prisma client 和本地 migration 已切到 SQLite/D1；订单创建/完成/取消、下载去重/计数、点赞/收藏/评论/浏览计数已改为 D1 batch。普通挂牌创建、举报审核和代课报价创建仍被 fail-closed 拦截，且原子批处理尚未完成本地并发验收，**目前不能部署承载完整业务写入**。R2 上传桶、发信方案和 Worker 运行时/体积也仍需验证。

Node 生产环境必须提供 `SITE_URL`（HTTPS 公网地址）和 ≥32 字符的 `AUTH_SECRET`，
缺失或不合规会在启动时直接报错。

> 具体的环境变量、迁移步骤、Cloudflare 的边界条件，都写在 **[AGENTS.md](AGENTS.md)** 里。

## 上线前待办（Pre-launch Checklist）

### 部署时必须做

- [ ] **环境变量名对齐**：配置写的是 `SITE_URL`，**不是** `NEXT_PUBLIC_SITE_URL`
      （本地 `.env` 里曾写错导致构建期直接报错）。
- [ ] `SITE_URL="https://<真实域名>"`——必须 HTTPS 公网地址，localhost/HTTP 会在启动时被拒绝。
- [ ] `AUTH_SECRET`：≥32 字符随机值；代码会拒绝示例密钥和短密钥。
- [ ] `DATABASE_URL` 指向持久卷上的生产库，**不要**沿用 `dev.db`。
- [ ] `STORAGE_DIR` 指向持久卷目录（上传文件），和数据库同卷最省心。
- [ ] `eslint.config.mjs` 里 `.next-debug/**` 忽略项需随部署代码一并保留。

### 部署后必须验证

- [ ] 注册 → 邮箱确认 → 登录全流程（SMTP 未配置时确认邮件发不出，见下一条）。
- [ ] 配置 SMTP（`SMTP_HOST/USER/PASS/FROM`，参考 [docs/email-service.md](docs/email-service.md)）；
      不配也能跑，但所有通知邮件只会保存不会发出。
- [ ] 挂牌 → 授权下载 → 订单完成/取消（库存自动回补）。
- [ ] 代课盘口：双向挂单 → 撮合亮起 → 接单。
- [ ] 移动端布局、深色主题、键盘焦点（Tab 遍历）过一遍。

### 强烈建议

- [ ] `NEXT_PUBLIC_REGISTRATION_OPEN=false`：小范围内测时先关公开注册，手动开号。
- [ ] **备份演练**：在隔离环境验证 SQLite 库 + `STORAGE_DIR` 的备份/恢复流程；
      生产库上禁止跑 `db:reset` / seed。
- [ ] **代课政策**：确认学校对有偿代课与学术诚信的规定；无法确认前考虑
      `NEXT_PUBLIC_REGISTRATION_OPEN=false` 并评估是否先下线代课市场。
- [ ] 补隐私说明：收集哪些数据、保留期限、账户/内容删除流程、举报受理渠道与时限、版权投诉处理。
- [ ] 邮件失败观测：SMTP 发送失败目前只有日志，安排人工补发流程。

### 已知遗留（不阻塞小范围试运行）

- Cloudflare Workers / vinext 路线已接入 Prisma D1 adapter、SQLite schema、D1 `DB` binding 和本地 migration。普通挂牌创建、订单及库存联动、举报处理、代课报价、点赞/收藏/评论、浏览计数、下载去重/计数均已改为单条语句或 D1 原子 batch；Worker guard 会 fail-closed 拦截未来未迁移的显式 Prisma `$transaction`。这些原子写路径尚未完成本地并发与端到端验收。Worker 构建仍被本机损坏的依赖文件阻断，R2、发件服务和 bundle 体积也待验证；完整业务尚不能部署。
- 死代码：`src/server/market.ts` 有约 8 个零调用导出函数（`getMarketSnapshot`、
  `getRecentMarketEvents`、`getHotCourses` 等），要么删掉要么接回页面。

## 更多

| 想看什么 | 去哪里 |
| --- | --- |
| 改代码：目录分工、约定、命令、坑 | [`AGENTS.md`](AGENTS.md) |
| Logo 与配色规范 | [`BRAND.md`](BRAND.md) |
| 配置提示邮件 SMTP | [`docs/email-service.md`](docs/email-service.md) |

项目处于 **in dev** 阶段，没有历史包袱：页面被替换时直接删掉，只对确有外部书签价值的旧规则页保留 301。

---

维护：[Team SwufeFox](https://github.com/SwufeFox) · Magixyne
